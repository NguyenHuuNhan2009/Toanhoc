// Bộ đọc dữ kiện (luật, không AI): đề đã chuẩn hoá → khối, hình dạng, phương trình, điểm phụ, câu hỏi.
// Mỗi mẫu câu đọc được thì đánh dấu đoạn chữ tương ứng; đoạn còn lại có nội dung toán học được trả về ở "unread"
// để giao diện ghi "chưa đọc được" — không đoán, không bỏ qua trong im lặng.

import type { Eq, FactStatus, Geo, PConstruction, PMark, PPlaneDef, PProof, PQuestion, PRef, Trig } from './problem';
import { namesOf } from './solve';
import { approxAt, ITEM, itemName, readDegrees, readValue, roundDigits, sentenceStart, type Val } from './text';

/** một tên điểm: A, A', B1 */
const NM = "[A-Z](?:'{1,2}|\\d)?";
const END = "(?![A-Za-z'\\d])";
const SEG = `(?:${NM}){2}`;
const SEP = '\\s*(?:, va |,|;| va )\\s*';
const NLIST = `${NM}(?:${SEP}(?:diem )?${NM})*`;

/** tham chiếu trong đề, kể cả loại chung chung ("cạnh bên", "mặt bên") */
export type GRef = PRef | { type: 'lateral' } | { type: 'latFace' } | { type: 'baseEdge' };

export type SolidKey = 'pyramid' | 'frustum' | 'prism' | 'cube' | 'cuboid' | 'tetra' | 'tetra-regular' | 'octahedron' | 'cone' | 'cylinder' | 'cone-frustum' | 'sphere' | 'hemisphere';

export interface SolidInfo {
    key: SolidKey;
    labels: string[];
    apex?: string;
    base: string[];
    top: string[];
    /** chóp đều, lăng trụ đều */
    regular: boolean;
    /** lăng trụ đứng, hộp đứng */
    right: boolean;
    /** hình hộp: đáy là hình bình hành */
    box?: boolean;
    /** khối tròn xoay: các điểm trên đường tròn đáy mà đề đặt tên */
    rim?: RimInfo;
    /** câu mô tả khối khi cụm từ trong đề bị chen số liệu, và đoạn chữ đã đọc */
    say?: string;
    also?: [number, number];
    title: string;
    at: number;
    end: number;
}

export interface RimInfo {
    /** hai đầu của một dây cung */
    pts: string[];
    /** hình trụ: hai đỉnh của thiết diện trên đáy kia, cùng thứ tự */
    top?: string[];
    /** dây cung là đường kính (thiết diện qua trục) */
    axial?: boolean;
    /** hình trụ: điểm thứ hai nằm trên đường tròn đáy kia */
    far?: string;
    /** hình trụ: hình chữ nhật có hai cạnh là dây cung của hai đáy nhưng không song song với trục */
    slant?: boolean;
    /** cụm từ đặt tên các điểm này (at = end: không có cụm riêng) */
    at: number;
    end: number;
}

export interface Item {
    at: number;
    end: number;
    text: string;
    eqs: Eq[];
    /** các cách hiểu khác nhau (thử lần lượt) */
    alts?: Eq[][];
    note?: string;
    status?: FactStatus;
}

export type ShapeKind = 'equi' | 'right' | 'iso' | 'rightIso' | 'square' | 'rect' | 'rhombus' | 'para' | 'trap' | 'trapRight' | 'trapIso' | 'halfHex' | 'hex' | 'pent';

export interface Shape {
    kind: ShapeKind;
    /** đỉnh góc vuông / đỉnh cân */
    at: string[];
    /** hai đáy hoặc đáy lớn của hình thang đã nêu */
    parallel?: [string, string];
    diameter?: [string, string];
    pos: number;
}

export interface ConItem {
    c: PConstruction;
    at: number;
    end: number;
    text: string;
}

export interface Statement {
    solid: SolidInfo | null;
    /** hình dạng của mặt đáy */
    baseShapes: Shape[];
    items: Item[];
    cons: ConItem[];
    planeDefs: { name: string; def: PPlaneDef; text: string }[];
    questions: PQuestion[];
    proofs: PProof[];
    unread: string[];
    usesA: boolean;
    /** các đơn vị đo xuất hiện sau số: cm, dm, m */
    metric: string[];
    /** cụm từ gọi tên khối trong đề */
    solidText: string;
    /** mọi tên điểm xuất hiện trong đề */
    names: string[];
    /** tên do ứng dụng đặt cho điểm đề chỉ mô tả ("trung điểm của SA") */
    given: string[];
    /** các đoạn của đề đã đọc và chưa đọc được, không chồng lên nhau */
    marks: PMark[];
    /** thiết diện của khối tròn xoay */
    faces: string[][];
    circles: string[];
}

// ------------------------------------------------------------------ nhận dạng khối

const TWO = `(${NM})(?:, | va |; ?)(?:diem )?(${NM})${END}`;

/** tên tâm đáy và đỉnh (hình trụ: tâm đáy kia; mặt cầu: tâm) theo đề */
function axisNames(T: string, key: SolidKey): [string, string] {
    const one = (...list: string[]) => {
        for (const re of list) {
            const m = new RegExp(re).exec(T);
            if (m) return m;
        }
        return null;
    };
    const L = `(${NM})${END}`;
    if (key === 'cone') {
        const S = one(`(?:hinh|khoi|mat) non(?: tron xoay)?,? (?:co |voi )?dinh (?:la )?${L}`)?.[1] ?? 'S';
        const O = one(`(?:hinh|duong) tron (?:day )?(?:tam (?:la )?)?\\(?${L}`, `tam (?:cua )?(?:(?:hinh|duong) tron )?(?:mat )?(?:day )?(?:la )?${L}`, `(?:duong cao|truc|chieu cao) (?:la )?${S}${L}`)?.[1];
        return [O && O !== S ? O : S === 'O' ? 'I' : 'O', S];
    }
    if (key === 'cylinder') {
        const m = one(`tam (?:lan luot )?(?:la )?(${NM})(?:, | va |; ?)(?:tam )?${L}`, `\\((${NM})(?:; ?[^)]*)?\\)(?:, | va |, va )(?:(?:hinh|duong) tron )?\\((${NM})(?:; ?[^)]*)?\\)`);
        return m && m[1] !== m[2] ? [m[1], m[2]] : ['O', "O'"];
    }
    const O = one(`(?:hinh|khoi|mat|qua) cau(?: \\([A-Z]\\))?,? (?:co |voi )?tam (?:la )?${L}`, `cau \\((${NM})(?:;|,)`)?.[1];
    return [O ?? 'O', O === 'A' ? 'M' : 'A'];
}

/** các điểm trên đường tròn đáy của hình nón, hình trụ: dây cung AB, thiết diện (SAB), ABB'A' */
function rimOf(T: string, key: SolidKey, O: string, S: string): RimInfo | null {
    if (key !== 'cone' && key !== 'cylinder') return null;
    const own = [O, S];
    // chỗ khớp phải ở đầu một tên (AB trong SAB, B trong A'B thì không tính)
    const find = (src: string, n = 2): { p: string[]; m: RegExpExecArray } | null => {
        const re = new RegExp(src, 'g');
        for (let m = re.exec(T); m; m = re.exec(T)) {
            re.lastIndex = Math.max(re.lastIndex, m.index + 1);
            if (m.index && /[A-Za-z'\d]/.test(T[m.index - 1])) {
                re.lastIndex = m.index + 1;
                continue;
            }
            const p = namesOf(m.slice(1).filter(Boolean).join(''));
            if (p.length === n && new Set(p).size === n && !p.some((x) => own.includes(x))) return { p, m };
        }
        return null;
    };
    const RIM = '(?:duong tron day|duong tron|hinh tron day|hinh tron|mat day|day)';
    const LAY = '(?:lay|cho|co|goi|chon)(?: lan luot)?(?: (?:hai|cac))?(?: diem)?';
    const O1 = `\\(?${O}(?:; ?[^)]*)?\\)?`,
        O2 = `\\(?${S}(?:; ?[^)]*)?\\)?`;
    const TAIL = new RegExp(`^(?: (?:day|tam))*(?: ${O1}(?:, va |, | va )(?:(?:duong|hinh) tron |tam )?${O2})?(?: (?:cua )?(?:hinh|khoi) (?:non|tru))?(?: (?:da cho|nay|do|tren))?`);
    const span = (m: RegExpExecArray, p: string[]) => {
        const from = m.index + Math.max(0, m[0].search(new RegExp(`\\b${p[0]}(?![\\d'])`)));
        const lead = /^(?:tren|thuoc|day|hai|2|\(|cat)/.test(m[0]);
        const end = m.index + m[0].length;
        return { at: lead ? m.index : from, end: end + TAIL.exec(T.slice(end))![0].length };
    };
    if (key === 'cylinder') {
        // "A, B lần lượt thuộc hai đường tròn đáy", "A thuộc (O), B thuộc (O')"
        const ON = '(?:(?:la|hai|cac|diem|lan luot|nam|cung|di dong|thay doi) )*(?:thuoc|tren|o)(?: tren)?';
        const far =
            find(`(?:tren |thuoc )?(?:hai|2) ${RIM}[^.;]{0,40}? (?:lan luot )?${LAY} ${TWO}`) ??
            find(`${TWO} ${ON} (?:hai|2) ${RIM}`) ??
            find(`${TWO} ${ON} (?:cac )?(?:(?:duong|hinh) tron )?\\(${O}(?:; ?[^)]*)?\\)(?:,| va|, va) (?:(?:duong|hinh) tron )?\\(${S}`) ??
            find(`\\(${O}(?:; ?[^)]*)?\\)(?:,| va|, va) \\(${S}(?:; ?[^)]*)?\\)[^.;]{0,20}? (?:lan luot )?${LAY} ${TWO}`) ??
            find(`(${NM}) (?:nam )?(?:thuoc|tren) (?:(?:duong|hinh) tron )?(?:day )?(?:tam )?${O1}(?:,| va|, va)(?: diem)? (${NM}) (?:nam )?(?:thuoc|tren) (?:(?:duong|hinh) tron )?(?:day )?(?:tam )?${O2}`);
            // (mỗi điểm một vế câu)
        const apart = far ?? find(`(?:tren |thuoc )(?:(?:duong|hinh) tron )?(?:day )?(?:tam )?${O1} ${LAY} (${NM})(?:,| va|, va|;)? (?:tren |thuoc )(?:(?:duong|hinh) tron )?(?:day )?(?:tam )?${O2} ${LAY} (${NM})${END}`);
        if (apart) return { pts: [apart.p[0]], far: apart.p[1], ...span(apart.m, apart.p) };
        const box = find(`(?:hinh vuong|hinh chu nhat|thiet dien|tu giac|mat phang)(?: la)? \\(?((?:${NM}){4})${END}`, 4);
        if (box) {
            const [a, b, c, d] = box.p;
            const near = T.slice(sentenceStart(T, box.m.index), box.m.index + box.m[0].length);
            const axial = /qua truc/.test(near) && !/khong (?:di )?qua truc/.test(near) ? { axial: true } : {};
            // không song song với trục: "(ABCD) tạo với đáy góc…", "BC không phải là đường sinh"
            const slant = new RegExp(`(?:khong (?:phai )?(?:la |song song voi )(?:duong sinh|truc))|\\(?${box.p.join('')}\\)? (?:cung )?(?:tao|hop) voi (?:mat phang |mat )?(?:chua )?day|goc giua (?:mat phang )?\\(?${box.p.join('')}\\)? va (?:mat phang |mat )?(?:chua )?day`).test(T) ? { slant: true } : {};
            return { ...(b === `${a}'` ? { pts: [a, d], top: [b, c] } : { pts: [a, b], top: [d, c] }), ...axial, ...slant, at: box.m.index, end: box.m.index };
        }
    }
    const chord =
        find(`day(?: cung)?(?: la)? (${SEG})${END}`) ??
        find(`(${SEG}) la (?:mot )?day(?: cung)?(?![a-z])`) ??
        find(`cat (?:${RIM}|hinh non|hinh tru|mat non|mat tru)[^.;]{0,40}? (?:tai|o)(?: (?:hai|cac))?(?: diem)?(?: phan biet)? ${TWO}`) ??
        find(`(?:tren|thuoc) ${RIM}[^.;]{0,30}? ${LAY} ${TWO}`) ??
        find(`${TWO} (?:(?:la|hai|cac|diem|phan biet|bat ky|cung|nam|di dong|thay doi) )*(?:thuoc|tren|o)(?: tren)? ${RIM}`) ??
        (key === 'cone' ? find(`\\(${S}(${NM})(${NM})\\)`) ?? find(`(?:tam giac|thiet dien)(?: (?:deu|vuong|can|la))* ${S}(${NM})(${NM})${END}`) ?? find(`duong sinh ${S}(${NM})(?:, | va )${S}(${NM})${END}`) : null);
    if (!chord) {
        // chỉ một điểm được đặt tên: đường sinh SM, bán kính đáy OM, đường sinh AA'
        const one =
            (key === 'cone' ? find(`(?:duong sinh|do dai) (?:l = )?${S}(${NM})${END}`, 1) : find(`duong sinh (${NM})${NM}${END}`, 1)) ?? find(`ban kinh (?:day |duong tron day )?(?:r = )?${O}(${NM})${END}`, 1) ?? find(`(?:diem )?(${NM}) (?:la (?:mot )?diem )?(?:bat ky |nam )*(?:thuoc|tren) ${RIM}`, 1);
        return one && { pts: one.p, at: one.m.index, end: one.m.index };
    }
    const near = T.slice(sentenceStart(T, chord.m.index), chord.m.index + chord.m[0].length + 40);
    const named = /^(?:\(|tam giac|thiet dien|duong sinh)/.test(chord.m[0]);
    return { pts: chord.p, ...(named ? { at: chord.m.index, end: chord.m.index } : span(chord.m, chord.p)), ...(key === 'cone' && /qua truc/.test(near) && !/khong (?:di )?qua truc|day cung|cat (?:duong tron )?day/.test(near) ? { axial: true } : {}) };
}

/** "quay tam giác ABC (vuông tại A) quanh cạnh AB", "quay hình chữ nhật ABCD quanh trục MN": hình nón, hình trụ */
function revolved(T: string): SolidInfo | null {
    const q = new RegExp(`(?:quay|xoay)(?![a-z])[^.;]{0,90}?quanh (?:(?:xung|truc|canh|duong thang|duong cao|duong trung tuyen|goc vuong|quay|la|cua|no|chua|doan thang|doan) )*(${SEG})${END}`).exec(T);
    if (!q) return null;
    const [x, y] = namesOf(q[1]);
    const after = q.index + q[0].length;
    const tail = /^(?:,? (?:thi |ta )?(?:(?:hinh|duong gap khuc) (?:[A-Z]'?\d?)+ )?(?:sinh ra|tao thanh|tao ra|tao nen|thu duoc|nhan duoc|duoc|la)[^.;,]{0,12}? ?(?:mot |cac )?(?:(?:hinh|khoi) (?:non|tru|tron xoay)(?: tron xoay)?))?/.exec(T.slice(after))!;
    // "Quay tam giác ABC vuông tại A có AB = 6, AC = 8 quanh cạnh AC": số liệu nằm giữa để các luật khác đọc
    const split = /[=\d]|vuong|deu/.test(T.slice(q.index + 4, q.index + q[0].lastIndexOf('quanh')));
    const at = split ? q.index + q[0].lastIndexOf('quanh') : q.index,
        end = after + tail[0].length;
    const mk = (key: 'cone' | 'cylinder', labels: string[], rim?: RimInfo): SolidInfo => ({ key, labels, base: [], top: [], regular: false, right: false, title: key === 'cone' ? 'Hình nón' : 'Hình trụ', at, end, ...(key === 'cone' ? { apex: labels[1] } : {}), ...(rim ? { rim } : {}), ...(split ? { say: `Quay quanh ${x}${y} được ${key === 'cone' ? 'hình nón' : 'hình trụ'}`, also: [q.index, q.index + 4] as [number, number] } : {}) });
    const tri = new RegExp(`tam giac(?: (?:vuong|can|deu))* ((?:${NM}){3})${END}`).exec(T);
    const quad = new RegExp(`(?:hinh chu nhat|hinh vuong) ((?:${NM}){4})${END}`).exec(T);
    if (tri && !quad) {
        const N = namesOf(tri[1]);
        const [inX, inY] = [N.includes(x), N.includes(y)];
        const right = new RegExp(`vuong(?: can)? (?:tai|o) (?:dinh )?(${NM})${END}`).exec(T)?.[1] ?? new RegExp(`goc (${NM}) (?:=|bang) 90`).exec(T)?.[1] ?? N.find((v) => {
            const [a, b] = N.filter((n) => n !== v);
            return new RegExp(`(?:${v}${a}|${a}${v}) (?:⊥|vuong goc (?:voi )?) ?(?:${v}${b}|${b}${v})|(?:${v}${b}|${b}${v}) (?:⊥|vuong goc (?:voi )?) ?(?:${v}${a}|${a}${v})|goc ${a}${v}${b} (?:=|bang) 90`).test(T);
        });
        if (inX && inY) {
            // cạnh góc vuông: hình nón; cạnh huyền: hai hình nón ghép lại (chưa hỗ trợ)
            const c = right === x ? x : right === y ? y : null;
            const top = c === x ? y : x;
            return c ? mk('cone', [c, top, N.find((n) => n !== x && n !== y)!]) : null;
        }
        if (inX !== inY) {
            const [A, H] = inX ? [x, y] : [y, x];
            const [B, C] = N.filter((n) => n !== A);
            const sym = /tam giac(?: vuong)? (?:deu|can)|deu (?:canh|co canh)/.test(T);
            const foot = new RegExp(`duong cao (?:la )?(?:${A}${H}|${H}${A})|trung tuyen (?:la )?(?:${A}${H}|${H}${A})|${H} la (?:trung diem|chan duong cao)`).test(T);
            return sym && foot ? mk('cone', [H, A, B], { pts: [B, C], axial: true, at: 0, end: 0 }) : null;
        }
        return null;
    }
    if (quad) {
        const N = namesOf(quad[1]);
        const [i, j] = [N.indexOf(x), N.indexOf(y)];
        if (i >= 0 && j >= 0) {
            const d = (j - i + 4) % 4;
            if (d === 2) return null;
            return mk('cylinder', [x, y, N[(i - d + 4) % 4], N[(j + d) % 4]]);
        }
        // M, N là trung điểm hai cạnh đối: trục là đường trung bình
        const m = new RegExp(`(${NM})(?:, | va )(${NM}) (?:(?:lan luot|tuong ung|theo thu tu) )*la (?:cac )?trung diem (?:cua )?(?:(?:cac|hai) )?(?:canh )?(${SEG})(?:,| va|, va) (?:canh )?(${SEG})`).exec(T);
        if (!m) return null;
        const mids = new Map([[m[1], namesOf(m[3])], [m[2], namesOf(m[4])]]);
        const [s1, s2] = [mids.get(x), mids.get(y)];
        if (!s1 || !s2) return null;
        const next = (p: string) => s2.find((n) => Math.abs(N.indexOf(p) - N.indexOf(n)) % 2 === 1);
        const [b, c] = [next(s1[0]), next(s1[1])];
        return b && c && b !== c ? mk('cylinder', [x, y, s1[0], b], { pts: [s1[0], s1[1]], top: [b, c], axial: true, at: 0, end: 0 }) : null;
    }
    return null;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const COUNT: Record<string, number> = { 'tam giac': 3, 'tu giac': 4, 'ngu giac': 5, 'luc giac': 6 };
const COUNT_NAME: Record<number, string> = { 3: 'tam giác', 4: 'tứ giác', 5: 'ngũ giác', 6: 'lục giác' };
const countIn = (w: string) => Object.entries(COUNT).find(([k]) => w.includes(k))?.[1];

export function detectSolid(T: string): SolidInfo | null {
    const nameAt = (i: number) => {
        const m = new RegExp(`^\\s*((?:${NM}){1,8})(?:\\.((?:${NM}){1,8}))?${END}`).exec(T.slice(i));
        return m && { a: namesOf(m[1]), b: m[2] ? namesOf(m[2]) : null, end: i + m[0].length };
    };
    const dotted = (ok: (a: string[], b: string[]) => boolean) => {
        for (const m of T.matchAll(new RegExp(`((?:${NM}){1,8})\\.((?:${NM}){1,8})${END}`, 'g'))) {
            if (/[A-Za-z'\d]/.test(T[m.index - 1] ?? ' ')) continue;
            const a = namesOf(m[1]),
                b = namesOf(m[2]);
            if (ok(a, b)) return { a, b };
        }
        return null;
    };
    const mk = (s: Partial<SolidInfo> & { key: SolidKey; title: string; at: number; end: number }): SolidInfo => ({ labels: [], base: [], top: [], regular: false, right: false, ...s });

    const found: SolidInfo[] = [];
    const first = (re: RegExp, f: (m: RegExpExecArray) => SolidInfo | null) => {
        const g = new RegExp(re.source, 'g');
        let m: RegExpExecArray | null;
        while ((m = g.exec(T))) {
            if (/[a-z]/.test(T[m.index - 1] ?? ' ')) continue;
            const s = f(m);
            if (s) {
                found.push(s);
                return;
            }
        }
    };
    const W = '((?: (?:tam giac|tu giac|ngu giac|luc giac|deu|dung|xien|vuong|gan deu))*)';

    first(new RegExp(`(?:(?:hinh|khoi) )?chop(?! cut)${W}`), (m) => {
        const nm = nameAt(m.index + m[0].length);
        const tail = nm ? /^\s+deu(?![a-z])/.exec(T.slice(nm.end)) : null;
        const w = m[1];
        const regular = /deu/.test(w) || !!tail;
        let apex = 'S',
            base: string[] = [];
        let end = m.index + m[0].length;
        if (nm && nm.b && nm.a.length === 1 && nm.b.length >= 3) [apex, base, end] = [nm.a[0], nm.b, nm.end];
        else if (nm && nm.b && nm.b.length === 1 && nm.a.length >= 3) [apex, base, end] = [nm.b[0], nm.a, nm.end];
        else if (nm && !nm.b && nm.a.length >= 4) [apex, base, end] = [nm.a[0], nm.a.slice(1), nm.end];
        else {
            const d = dotted((a, b) => a.length === 1 && b.length >= 3);
            if (d) [apex, base] = [d.a[0], d.b];
            else {
                const n = countIn(w) ?? (/day[^.;]{0,24}(?:tam giac)/.test(T.slice(end, end + 60)) ? 3 : 4);
                base = LETTERS.slice(0, n);
            }
        }
        const n = base.length;
        return mk({ key: 'pyramid', labels: [apex, ...base], apex, base, regular, title: regular ? `Hình chóp ${COUNT_NAME[n] ?? ''} đều`.replace(/\s+/g, ' ') : 'Hình chóp', at: m.index, end: tail && nm ? nm.end + tail[0].length : end });
    });
    first(new RegExp(`(?:(?:hinh|khoi) )?tu dien${W}`), (m) => {
        const nm = nameAt(m.index + m[0].length);
        const labels = nm ? [...nm.a, ...(nm.b ?? [])] : ['A', 'B', 'C', 'D'];
        if (labels.length !== 4) return null;
        const deu = /(?:^| )deu/.test(m[1].replace(/gan deu/, ''));
        return mk({ key: deu ? 'tetra-regular' : 'tetra', labels, base: labels.slice(1), title: deu ? 'Tứ diện đều' : 'Tứ diện', at: m.index, end: nm?.end ?? m.index + m[0].length, regular: deu });
    });
    const halves = (i: number, def: number) => {
        const nm = nameAt(i);
        const ok = (a: string[], b: string[]) => a.length === b.length && a.length >= 3;
        let a: string[], b: string[], end = i;
        if (nm?.b && ok(nm.a, nm.b)) [a, b, end] = [nm.a, nm.b, nm.end];
        else if (nm && !nm.b && nm.a.length >= 6 && nm.a.length % 2 === 0) [a, b, end] = [nm.a.slice(0, nm.a.length / 2), nm.a.slice(nm.a.length / 2), nm.end];
        else {
            const d = dotted(ok);
            a = d?.a ?? LETTERS.slice(0, def);
            b = d?.b ?? a.map((x) => `${x}'`);
        }
        return { a, b, end };
    };
    first(new RegExp(`(?:(?:hinh|khoi) )?chop cut${W}`), (m) => {
        const w = m[1];
        const j = m.index + m[0].length;
        const { a, b, end } = halves(j, countIn(w) ?? 4);
        const regular = /deu/.test(w) || /^\s+deu(?![a-z])/.test(T.slice(Math.max(end, j)));
        return mk({ key: 'frustum', labels: [...a, ...b], base: a, top: b, regular, title: regular ? `Hình chóp cụt ${COUNT_NAME[a.length] ?? ''} đều`.replace(/\s+/g, ' ') : 'Hình chóp cụt', at: m.index, end: Math.max(end, j) });
    });
    first(new RegExp(`(?:(?:hinh|khoi) )?lang tru${W}`), (m) => {
        const w = m[1];
        const j = m.index + m[0].length;
        const { a, b, end } = halves(j, countIn(w) ?? 3);
        const regular = /deu/.test(w);
        const right = regular || /dung/.test(w);
        return mk({ key: 'prism', labels: [...a, ...b], base: a, top: b, regular, right, title: regular ? `Lăng trụ ${COUNT_NAME[a.length] ?? ''} đều`.replace(/\s+/g, ' ') : right ? 'Lăng trụ đứng' : 'Lăng trụ', at: m.index, end: Math.max(end, j) });
    });
    first(/(?:(?:hinh|khoi) )?lap phuong/, (m) => {
        const j = m.index + m[0].length;
        const { a, b, end } = halves(j, 4);
        if (a.length !== 4) return null;
        return mk({ key: 'cube', labels: [...a, ...b], base: a, top: b, regular: true, right: true, title: 'Hình lập phương', at: m.index, end: Math.max(end, j) });
    });
    first(/(?:hinh|khoi) hop((?: (?:chu nhat|dung|xien|thoi))*)/, (m) => {
        const j = m.index + m[0].length;
        const { a, b, end } = halves(j, 4);
        if (a.length !== 4) return null;
        const cn = /chu nhat/.test(m[1]);
        return mk({ key: cn ? 'cuboid' : 'prism', labels: [...a, ...b], base: a, top: b, right: cn || /dung/.test(m[1]), box: true, title: cn ? 'Hình hộp chữ nhật' : /dung/.test(m[1]) ? 'Hình hộp đứng' : 'Hình hộp', at: m.index, end: Math.max(end, j) });
    });
    first(/(?:(?:hinh|khoi) )?(?:bat dien|tam mat) deu/, (m) => {
        const nm = nameAt(m.index + m[0].length);
        return mk({ key: 'octahedron', labels: ['A', 'B', 'C', 'D', 'E', 'F'], regular: true, title: 'Bát diện đều', at: m.index, end: nm?.end ?? m.index + m[0].length });
    });
    const turned = revolved(T);
    if (turned) return turned;
    const poly = found.sort((x, y) => x.at - y.at)[0];
    // khối tròn xoay: chỉ khi đề không nói về khối đa diện trước đó
    const round: SolidInfo[] = [];
    const one = (re: RegExp, s: Omit<Parameters<typeof mk>[0], 'at' | 'end'>) => {
        const m = re.exec(T);
        if (m) round.push(mk({ ...s, at: m.index, end: m.index + m[0].length }));
    };
    one(/(?:(?:hinh|khoi|mat) )?non cut/, { key: 'cone-frustum', labels: ['O', "O'", 'A', "A'"], title: 'Hình nón cụt' });
    one(/(?:hinh|khoi|mat) non(?! cut)(?![a-z])/, { key: 'cone', labels: ['O', 'S', 'A'], apex: 'S', title: 'Hình nón' });
    one(/(?:hinh|khoi|mat) tru(?![a-z])(?: tron xoay)?/, { key: 'cylinder', labels: ['O', "O'", 'A', "A'"], title: 'Hình trụ' });
    one(/nua (?:hinh|khoi|mat) cau|ban cau/, { key: 'hemisphere', labels: ['O', 'A'], title: 'Bán cầu' });
    one(/(?:hinh|khoi|mat|qua) cau(?! (?:ngoai|noi) tiep)/, { key: 'sphere', labels: ['O', 'A'], title: 'Mặt cầu' });
    round.sort((x, y) => x.at - y.at);
    if (poly && (!round[0] || round[0].key === 'sphere' || round[0].key === 'hemisphere' || poly.at < round[0].at)) return poly;
    if (round[0]) {
        const s = round[0];
        if (s.key === 'cone-frustum') return s;
        const [o, x] = axisNames(T, s.key);
        if (s.key !== 'cone' && s.key !== 'cylinder') return { ...s, labels: [o, x] };
        const rim = rimOf(T, s.key, o, x);
        const r0 = rim?.pts[0] ?? ['A', 'M', 'B', 'N'].find((n) => n !== o && n !== x)!;
        return { ...s, ...(rim ? { rim } : {}), ...(s.key === 'cone' ? { apex: x } : {}), labels: s.key === 'cone' ? [o, x, r0] : [o, x, r0, (rim?.slant ? null : rim?.top?.[0]) ?? `${r0}'`] };
    }
    // "trên đường thẳng vuông góc với (ABC) tại A lấy điểm S" — hình chóp không gọi tên
    const up = new RegExp(`(?:duong thang|tia)[^.;]{0,24} vuong goc (?:voi )?(?:mat phang )?(?:chua )?(?:tam giac |hinh vuong |hinh chu nhat |hinh thoi )?\\(?((?:${NM}){3,6})\\)?[^;]{0,60}? (?:lay|co|cho)(?: (?:mot|cac))? diem (${NM})${END}`).exec(T);
    if (up && !namesOf(up[1]).includes(up[2])) return mk({ key: 'pyramid', labels: [up[2], ...namesOf(up[1])], apex: up[2], base: namesOf(up[1]), title: 'Hình chóp', at: up.index, end: up.index });
    return null;
}

// ------------------------------------------------------------------ đọc dữ kiện

interface Obj {
    ref: GRef;
    start: number;
    end: number;
    plural: boolean;
}

interface Def {
    names: string[];
    end: number;
    /** tên gợi ý khi đề không đặt tên */
    prefs: string[];
    make: (names: string[]) => PConstruction[];
}

interface Term {
    seg: [string, string];
    k: number;
    over?: [string, string];
    end: number;
}

const FILLER = /^(cac|hai|ba|bon|moi|mot|nhung|duong thang|duong cheo|doan thang|doan|canh ben|canh day|canh|mat phang|mat ben|mat day|mat cheo|mat|day|dinh|diem|tam giac|tu giac|tia|duong cao|truc)(?![a-z])\s*/;
/** sau tên này là một mệnh đề mới → tên không thuộc danh sách phía trước */
const VERB = /^\s*(?:=|bang(?![a-z])|la(?![a-z])|vuong|⊥|∥|song song|tao(?![a-z])|hop(?![a-z])|co(?![a-z])|cat(?![a-z])|thuoc|nam(?![a-z])|lan luot(?! (?:lay|cho|goi|co|ta lay|tai|o)(?![a-z]))|cung|deu|doi|sao cho|theo thu tu|tuong ung|:|∩|gap|can(?![a-z]))/;
const EQW = /^\s*(?:(?:cung|deu|luon|se) )*(?:co )?(?:(?:do dai|so do|gia tri|do lon) )?(?:(?:cung|deu|la|lan luot) )*(?:bang|=|la|:|dai)(?![a-z])\s*/;
const FN = '(?:co ?sin|cos|sin|tang|tan|cotang|cot)(?![a-z])';
const fnOf = (w: string): Trig => (/^co ?s|^cosin/.test(w) ? 'cos' : /^sin/.test(w) ? 'sin' : /^cot/.test(w) ? 'cot' : 'tan');
const degOf = (fn: Trig, v: number): number => {
    const r = fn === 'cos' ? Math.acos(v) : fn === 'sin' ? Math.asin(v) : fn === 'tan' ? Math.atan(v) : Math.atan(1 / v);
    return (r * 180) / Math.PI;
};

const OBJ = `(?:\\((?:${NM}){3,8}\\)|\\((?:[A-Z]|[αβγ])\\)|(?:${NM}){1,8})`;
const FW = '(?:(?:cac|hai|ba|bon|moi|mot|nhung|duong thang|duong cheo|doan thang|doan|canh ben|canh day|canh|mat phang|mat ben|mat day|mat cheo|mat|day|dinh|diem|tam giac|tu giac|duong cao) )*';
const GEN = '(?:(?:cac |moi |hai |mot )?(?:canh ben|mat ben|mat phang day|mat day|canh day|day))';
const LISTB = new RegExp(`(?:^|[^A-Za-z'\\d])((?:${FW}${OBJ}|${GEN})(?:${SEP}(?:${FW}${OBJ}|${GEN}))*)\\s*((?:(?:cung|deu|lan luot|doi mot|luon|dong thoi|nay|cung nhau|se|thi) )*)$`);
const FWL = '(?:(?:cac|hai|ba|bon|canh ben|canh day|canh|doan thang|doan|duong cheo|duong cao|do dai) )*';
const COEF = '(?:(?:\\d+√\\d+|\\d+(?:[.,/]\\d+)?|√\\d+)\\s*)?';
const LHS = new RegExp(`(?:^|[^A-Za-z'\\d√/.,])(${FWL}${COEF}${SEG}(?:\\s*[/:]\\s*${SEG})?(?:${SEP}${FWL}${SEG})*)\\s*((?:(?:cung|deu|lan luot|co|do dai|dai|tuong ung|theo thu tu|luon|thi) ?)*)$`);

const SHAPE = /^(tam giac|hinh vuong|hinh chu nhat|hinh thoi|hinh binh hanh|hinh thang|nua luc giac deu|luc giac deu|ngu giac deu|tu giac)(?![a-z])\s*/;
const SHAPE_SRC = '(?:tam giac|hinh vuong|hinh chu nhat|hinh thoi|hinh binh hanh|hinh thang|nua luc giac deu|luc giac deu|ngu giac deu)(?![a-z])';

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** điểm ngầm trên đường tròn đáy của hình nón, hình trụ: cùng tâm và điểm mẫu xác định mặt đáy */
export const DISC = '_b';

/** done: các đoạn đã đọc ở nơi khác (tọa độ, phương trình mặt phẳng) */
export function readStatement(S: string, T: string, solid: SolidInfo | null, done: [number, number][] = []): Statement {
    const seen = new Uint8Array(T.length);
    for (const [a, b] of done) seen.fill(1, a, b);
    const items: Item[] = [];
    const cons: ConItem[] = [];
    const baseShapes: Shape[] = [];
    const questions: PQuestion[] = [];
    const planeDefs: Statement['planeDefs'] = [];
    /** điều cần chứng minh, mệnh đề cần xét đúng sai */
    const goals: (PProof & { at: number })[] = [];
    /** phần của mệnh đề đọc được đối tượng nhưng không thấy giá trị */
    const loose: { q: PQuestion; at: number; end: number }[] = [];
    /** mặt phẳng, đường thẳng vừa nhắc tới: chủ ngữ ẩn của "… cắt SA tại M" */
    const cutters: { at: number; end: number; ref: GRef }[] = [];
    let usesA = false;
    /** đoạn chữ của các câu hỏi, điều cần chứng minh, mệnh đề */
    const asked: [number, number][] = [];

    const mark = (a: number, b: number) => void seen.fill(1, a, Math.max(a, b));
    const busy = (i: number) => seen[i] === 1;
    const skip = (i: number) => {
        while (T[i] === ' ') i++;
        return i;
    };
    const eat = (i: number, re: RegExp) => {
        const j = skip(i);
        const m = re.exec(T.slice(j));
        return m ? j + m[0].length : i;
    };
    const orig = (a: number, b: number) =>
        S.slice(a, b)
            .replace(new RegExp(`${ITEM.source}\\s*`, 'g'), '')
            .trim()
            .replace(/^(?:và|có|biết|rằng|với|cho|gọi)\s+/i, '')
            .replace(/[\s,.;:]+$/, '');
    const sent = (i: number) => sentenceStart(S, i);

    /** các vị trí khớp mẫu, bắt đầu ở ranh giới chữ */
    function* each(src: string): Generator<RegExpExecArray> {
        const re = new RegExp(src, 'g');
        let m: RegExpExecArray | null;
        while ((m = re.exec(T))) {
            if (!m[0] || (/[A-Za-z'\d]/.test(T[m.index - 1] ?? ' ') && /[A-Za-z]/.test(T[m.index]))) {
                re.lastIndex = m.index + 1;
                continue;
            }
            yield m;
        }
    }

    // "(làm tròn kết quả đến hàng phần trăm)": cách ghi đáp số, không phải dữ kiện
    const approx = approxAt(S);
    const rounds: { at: number; end: number; digits: number }[] = [];
    for (const m of each('(?:\\( ?)?(?:(?:cac )?(?:ket qua|dap an|dap so)(?: (?:duoc|cuoi cung))? )?(?:va )?(?:lam tron|(?:lay )?(?:chinh xac|gan dung) (?:den|toi))(?:[^.;?)]|\\.(?=\\d))*\\)?')) {
        mark(m.index, m.index + m[0].length);
        const digits = roundDigits(m[0]);
        if (digits !== null) rounds.push({ at: m.index, end: m.index + m[0].length, digits });
    }

    // ---------------- các ý a) b) c) d): câu hỏi, mệnh đề cần xét đúng sai, hay điều cần chứng minh
    const marks = [...T.matchAll(new RegExp(ITEM.source, 'g'))].map((m) => m.index);
    const blocks = marks.map((at, k) => ({ at, end: marks[k + 1] ?? T.length, name: itemName(T[at]), kind: 'task' as 'task' | 'claim' | 'proof' }));
    // "… (III) SC ⊥ AB. Có bao nhiêu khẳng định đúng?": câu hỏi chung đứng sau ý cuối không thuộc ý đó
    if (blocks.length) {
        const last = blocks[blocks.length - 1];
        const m = /[.;?]\s+(?=(?:hoi |trong (?:cac|so) |so (?:cac )?(?:menh de|khang dinh|phat bieu|cau)|co (?:bao nhieu|may)|(?:menh de|khang dinh|phat bieu|cau) nao))/.exec(T.slice(last.at, last.end));
        if (m) {
            last.end = last.at + m.index + 1;
            mark(last.end, T.length);
        }
    }
    if (blocks.length) {
        const TASK = /(?:^|[^a-z])(?:tinh(?! (?:chat|dung))|tim|chung minh|cmr|chung to|xac dinh|bao nhieu|so sanh|viet phuong trinh)(?![a-z])/;
        const INTRO = /^.\s*(?:goi|cho|biet|lay|ke|gia su|neu|dung|ve)(?![a-z])/;
        const lead = T.slice(0, marks[0]);
        const near = lead.slice(-180);
        const proof = /(?:chung minh|cmr|chung to)[^.;]*$/.test(near);
        const claim = T[marks[0]] >= 'Ⓐ' || /tinh dung|(?:dung|sai),? (?:hay|hoac) (?:dung|sai)|(?:menh de|khang dinh|phat bieu|ket luan)(?![a-z])/.test(near);
        const part = (b: { at: number; end: number }) => T.slice(b.at, b.end);
        // không có lời dẫn: mọi ý đều là câu khẳng định thì đó là câu đúng/sai
        const bare = !proof && blocks.length > 1 && !TASK.test(lead) && blocks.every((b) => !TASK.test(part(b)) && !INTRO.test(part(b)));
        for (const b of blocks) if (!TASK.test(part(b))) b.kind = claim || bare ? 'claim' : proof ? 'proof' : 'task';
    }
    const blockOf = (i: number) => blocks.find((b) => i >= b.at && i < b.end) ?? null;
    const inProof = (i: number): boolean => {
        const b = blockOf(i);
        if (b) {
            if (b.kind === 'proof') return true;
            if (b.kind === 'claim') return false;
        }
        // "Chứng minh AH ⊥ SC; AK ⊥ SC": dấu chấm phẩy chưa hết phần chứng minh
        let s = sent(i);
        while (s > 1 && T[s - 1] === ';') s = sent(s - 1);
        const p = T.slice(Math.max(s, b?.at ?? 0), i);
        const a = Math.max(p.lastIndexOf('chung minh'), p.lastIndexOf('cmr'), p.lastIndexOf('chung to'));
        return a >= 0 && !/(?:^| )(?:tinh|biet)(?![a-z])/.test(p.slice(a));
    };
    const inClaim = (i: number) => blockOf(i)?.kind === 'claim';

    // ---------------- tên điểm
    const used = new Set<string>([...(solid?.labels ?? []), ...namesOf(T)]);
    const given: string[] = [];
    const fresh = (prefs: string[]): string => {
        const letters = [...prefs, 'H', 'K', 'I', 'M', 'N', 'P', 'Q', 'E', 'F', 'J', 'L', 'T', 'U', 'V', 'W'];
        let n = letters.find((p) => !used.has(p));
        for (let i = 1; !n; i++) if (!used.has(`H${i}`)) n = `H${i}`;
        used.add(n);
        given.push(n);
        return n;
    };
    const vertexSet = new Set(solid?.labels ?? []);
    const isRound = !!solid && ['cone', 'cylinder', 'cone-frustum', 'sphere', 'hemisphere'].includes(solid.key);
    /** điểm mẫu trên đường tròn (đáy) của khối tròn xoay, và điểm cùng đường sinh trên đáy kia */
    const rim = isRound ? solid!.labels[solid!.labels.length > 2 ? 2 : 1] : '';
    const rimTop = isRound ? (solid!.labels[3] ?? '') : '';
    /** tâm đáy và đỉnh (hình trụ: tâm đáy kia) */
    const [cO, cS] = isRound ? solid!.labels : ['O', 'S'];
    /** hình nón, hình trụ: mặt đáy có tên để tính góc, khoảng cách */
    const disc = !!solid && (solid.key === 'cone' || solid.key === 'cylinder');
    /** thiết diện không qua trục của hình nón, hình trụ: các đỉnh theo vòng (S, A, B hoặc A, B, B', A') */
    let cutPts: string[] = [];
    /** mặt cầu bị cắt theo đường tròn tâm H qua điểm mẫu */
    let ringAt = '';

    // ---------------- khối: cạnh bên, mặt bên, cạnh đáy
    const base = solid?.base ?? [];
    const nb = base.length;
    const lateral = (i: number): [string, string] | null => (!solid || !nb ? null : solid.apex ? [solid.apex, base[i]] : solid.top.length ? [base[i], solid.top[i]] : null);
    const latFace = (i: number): string[] | null => {
        if (!solid || !nb) return null;
        const j = (i + 1) % nb;
        return solid.apex ? [solid.apex, base[i], base[j]] : solid.top.length ? [base[i], base[j], solid.top[j], solid.top[i]] : null;
    };
    const baseEdge = (i: number): [string, string] | null => (nb ? [base[i], base[(i + 1) % nb]] : null);

    /** tham chiếu chung → cụ thể (đại diện) */
    const concrete = (r: GRef): PRef | null => {
        if (r.type === 'lateral' || r.type === 'baseEdge') {
            const s = r.type === 'lateral' ? lateral(0) : baseEdge(0);
            return s && { type: 'line', a: s[0], b: s[1] };
        }
        if (r.type === 'latFace') {
            const f = latFace(0);
            return f && { type: 'plane', pts: f };
        }
        if (r.type === 'base' && !nb) return disc ? r : null;
        return r;
    };
    const geo = (g: GRef): Geo | null => {
        const r = concrete(g);
        if (!r) return null;
        switch (r.type) {
            case 'point':
                return { p: r.name };
            case 'line':
                return { l: [r.a, r.b] };
            case 'plane':
                return { pl: r.pts };
            case 'base':
                return { pl: nb ? base : [cO, rim, DISC] };
            case 'named': {
                const d = planeDefs.find((x) => x.name === r.name)?.def;
                return d?.kind === 'points' ? { pl: d.pts } : d?.kind === 'perpLine' && d.p === ringAt ? { p: ringAt } : null;
            }
            case 'solid':
                return null;
        }
    };
    const kindOf = (r: GRef) => (r.type === 'point' ? 'p' : r.type === 'line' || r.type === 'lateral' || r.type === 'baseEdge' ? 'l' : 'pl');

    // ---------------- đọc một đối tượng, một danh sách
    function objAt(i: number): Obj | null {
        let j = skip(i);
        const start = j;
        let plural = false;
        let gen: '' | 'base' | 'lateral' | 'latFace' | 'baseEdge' = '';
        const round = disc || isRound ? roundObj(j) : null;
        if (round) return round;
        for (;;) {
            const m = FILLER.exec(T.slice(j, j + 24));
            if (!m) break;
            const w = m[1];
            if (/^(?:cac|hai|ba|bon|moi|nhung)$/.test(w)) plural = true;
            else if (w === 'mat day' || w === 'day') gen = 'base';
            else if (w === 'canh ben') gen = 'lateral';
            else if (w === 'mat ben') gen = 'latFace';
            else if (w === 'canh day') gen = 'baseEdge';
            j += m[0].length;
        }
        const r = T.slice(j, j + 60);
        let m = new RegExp(`^\\(\\s*((?:${NM}){3,8})\\s*\\)`).exec(r);
        if (m) return { ref: { type: 'plane', pts: namesOf(m[1]) }, start, end: j + m[0].length, plural };
        m = /^\(\s*([A-Z]|[αβγ])\s*\)/.exec(r);
        if (m) return { ref: { type: 'named', name: `(${m[1]})` }, start, end: j + m[0].length, plural };
        m = /^\(\s*(?:mat )?day\s*\)/.exec(r);
        if (m) return { ref: { type: 'base' }, start, end: j + m[0].length, plural };
        m = new RegExp(`^((?:${NM}){1,8})${END}`).exec(r);
        if (m) {
            const n = namesOf(m[1]);
            const ref: GRef = n.length === 1 ? { type: 'point', name: n[0] } : n.length === 2 ? { type: 'line', a: n[0], b: n[1] } : { type: 'plane', pts: n };
            return { ref, start, end: j + m[0].length, plural };
        }
        if (gen) {
            while (T[j - 1] === ' ') j--;
            return { ref: { type: gen }, start, end: j, plural };
        }
        return null;
    }

    /** hình nón, hình trụ, mặt cầu: "tâm của đáy", "trục", "đỉnh", "mặt phẳng thiết diện" */
    function roundObj(i: number): Obj | null {
        const OF = '(?: (?:cua )?(?:(?:hinh|khoi|mat) (?:non|tru|cau)|no)(?: (?:da cho|nay|do|tren|\\([A-Z]\\)))?)?';
        const read = (re: string) => new RegExp(`^${re}`).exec(T.slice(i));
        const name = (x: string) => `(?: ${x}${END})?`;
        let m = read(`(?:diem )?tam(?: (?:cua )?(?:(?:duong|hinh) tron )?(?:mat )?day)?${name(cO)}${OF}(?![a-z])`);
        if (m) return { ref: { type: 'point', name: cO }, start: i, end: i + m[0].length, plural: false };
        if (disc && (m = read(`(?:(?:duong thang )?(?:chua )?truc|duong cao)(?: (?:${cO}${cS}|${cS}${cO})${END})?${OF}(?![a-z])`)) && !new RegExp(`^ ?${SEG}`).test(T.slice(i + m[0].length))) return { ref: { type: 'line', a: cO, b: cS }, start: i, end: i + m[0].length, plural: false };
        if (disc && (m = read(`(?:(?:mat phang|mat) )?(?:chua )?(?:(?:duong|hinh) tron )?day${OF}(?![a-z])`)) && !/^ ?(?:\(|[A-Z]{3})/.test(T.slice(i + m[0].length))) return { ref: { type: 'base' }, start: i, end: i + m[0].length, plural: false };
        if (disc && solid!.key === 'cone' && (m = read(`dinh${name(cS)}${OF}(?![a-z])`)) && !new RegExp(`^ ?${NM}`).test(T.slice(i + m[0].length))) return { ref: { type: 'point', name: cS }, start: i, end: i + m[0].length, plural: false };
        if (cutPts.length && (m = read(`(?:(?:mat phang )?(?:chua |cua )?thiet dien|mat phang cat|mat phang (?:do|nay))(?: (?:do|nay|tren|noi tren))?(?![a-z])`)) && !/^ ?\(/.test(T.slice(i + m[0].length))) return { ref: { type: 'plane', pts: cutPlane() }, start: i, end: i + m[0].length, plural: false };
        return null;
    }
    /** ba điểm xác định mặt phẳng thiết diện */
    function cutPlane(): string[] {
        return cutPts.slice(0, cutPts.length === 3 ? 3 : 4);
    }

    /** tail: phần đứng sau danh sách vẫn nói về cả danh sách ("… đến BB' và CC' lần lượt bằng 1 và √3") */
    function listAt(i: number, max = 8, tail?: RegExp): { refs: GRef[]; end: number } | null {
        const a = objAt(i);
        if (!a) return null;
        const refs = [a.ref];
        let end = a.end;
        while (refs.length < max) {
            const s = new RegExp(`^${SEP}`).exec(T.slice(end));
            if (!s) break;
            const b = objAt(end + s[0].length);
            if (!b || kindOf(b.ref) !== kindOf(a.ref) || (VERB.test(T.slice(b.end)) && !tail?.test(T.slice(b.end)))) break;
            refs.push(b.ref);
            end = b.end;
        }
        return { refs, end };
    }

    /** danh sách đối tượng đứng ngay trước vị trí i (chủ ngữ) */
    function before(i: number): { refs: GRef[]; start: number; adv: string } | null {
        const s = sent(i);
        const m = LISTB.exec(T.slice(s, i));
        if (!m) return null;
        const from = s + m.index + m[0].indexOf(m[1]);
        const list: Obj[] = [];
        let j = from;
        const stop = from + m[1].length;
        while (j < stop) {
            const o = objAt(j);
            if (!o || o.end > stop) break;
            list.push(o);
            j = eat(o.end, new RegExp(`^(?:, va |,|;|va )\\s*`));
            if (j === o.end) break;
        }
        if (!list.length) return null;
        const last = list[list.length - 1];
        let run = list.slice();
        while (run.length > 1 && run.some((o) => kindOf(o.ref) !== kindOf(last.ref))) run = run.slice(1);
        if (!run[0].plural && !/cung|deu|doi mot|lan luot/.test(m[2])) run = [last];
        return { refs: run.map((o) => o.ref), start: run[0].start, adv: m[2] };
    }

    const segList = (i: number, max: number): { segs: [string, string][]; end: number } | null => {
        const segs: [string, string][] = [];
        let end = i;
        let j = i;
        while (segs.length < max) {
            j = eat(j, /^(?:(?:cua|cac|hai|ba|bon|canh ben|canh day|canh|doan thang|doan|duong cheo|duong thang|day|duong cao) )*/);
            const m = new RegExp(`^${SEG}${END}`).exec(T.slice(j));
            if (!m || (segs.length && VERB.test(T.slice(j + m[0].length)))) break;
            const n = namesOf(m[0]);
            segs.push([n[0], n[1]]);
            end = j + m[0].length;
            const s = new RegExp(`^${SEP}`).exec(T.slice(end));
            if (!s) break;
            j = end + s[0].length;
        }
        return segs.length ? { segs, end } : null;
    };

    const polyList = (i: number, max: number): { polys: string[][]; end: number } | null => {
        const polys: string[][] = [];
        let end = i;
        let j = i;
        while (polys.length < max) {
            j = eat(j, /^(?:(?:cua|cac|hai|ba|bon|tam giac deu|tam giac vuong|tam giac|tu giac|tu dien|hinh vuong|hinh chu nhat|hinh thoi|hinh binh hanh|hinh thang|mat ben|mat phang|mat|day) )*/);
            const m = new RegExp(`^\\(?((?:${NM}){3,8})${END}\\)?`).exec(T.slice(j));
            if (!m) {
                // "của đáy", "của mặt đáy"
                const d = /^(?:mat )?day(?![a-z])/.exec(T.slice(j)) ?? (/day $/.test(T.slice(Math.max(0, j - 5), j)) ? ([''] as unknown as RegExpExecArray) : null);
                if (d && !polys.length && nb) return { polys: [base], end: j + d[0].length };
                break;
            }
            polys.push(namesOf(m[1]));
            end = j + m[0].length;
            const s = new RegExp(`^${SEP}`).exec(T.slice(end));
            if (!s) break;
            j = end + s[0].length;
        }
        return polys.length ? { polys, end } : null;
    };

    const nameList = (i: number): { names: string[]; end: number } | null => {
        const j = eat(i, /^(?:(?:cac|hai|ba|mot|lan luot) )*(?:diem )?/);
        const m = new RegExp(`^${NLIST}${END}`).exec(T.slice(j));
        if (!m) return null;
        // bỏ tên cuối nếu nó mở đầu một mệnh đề mới: "tại M, N là trung điểm"
        let names = namesOf(m[0]);
        let end = j + m[0].length;
        if (names.length > 1 && /^\s*(?:la(?![a-z])|lan luot la|thuoc|=)/.test(T.slice(end))) {
            const cut = m[0].lastIndexOf(names[names.length - 1]);
            names = names.slice(0, -1);
            end = j + m[0].slice(0, cut).replace(new RegExp(`(?:${SEP})$`), '').length;
        }
        return { names, end };
    };
    /** tên đặt giữa cụm từ: "trung điểm M của AB", "giao điểm O của AC và BD" */
    const inline = (i: number): { names: string[]; end: number } => {
        const m = new RegExp(`^\\s*(${NLIST})${END}(?=\\s*(?:cua|canh|doan|duong|hai|tren|len|thuoc|la(?![a-z])|cac|vuong goc|,|\\.|;|$))`).exec(T.slice(i));
        return m ? { names: namesOf(m[1]), end: i + m[0].length } : { names: [], end: i };
    };

    // ---------------- giá trị
    const valueAt = (i: number, dim: number, need = true): Val | null => {
        const m = EQW.exec(T.slice(i));
        if (!m && need) return null;
        const v = readValue(S, i + (m ? m[0].length : 0), 'a', dim);
        if (!v) return null;
        // "gấp 2 lần…", "2AB": hệ số chứ không phải số đo
        if (v.pow === 0 && new RegExp(`^\\s?(?:[·*×]?\\s?${SEG}${END}|lan(?![a-z]))`).test(T.slice(v.end))) return null;
        if (v.pow > 0) usesA = true;
        return v;
    };
    /** giá trị lượng giác đã cho của một góc có tên: "tan φ = √2" */
    const symbolAngle = (sym: string): { deg: number; at: number; end: number } | null => {
        for (const m of each(`${FN}\\s*(?:cua )?(?:goc )?${sym}\\s*(?:=|bang)\\s*`)) {
            const v = readValue(S, m.index + m[0].length, '\u0000');
            const d = v && degOf(fnOf(m[0]), v.v);
            if (v && d) return { deg: d, at: m.index, end: v.end };
        }
        return null;
    };
    /** số đo góc sau một cụm từ: "bằng 60°", "một góc 30°", "góc φ với tan φ = √2", "có tan bằng 2" */
    const angleAt = (i: number): { deg: number; end: number } | null => {
        const w = /^\s*(?:(?:cung|deu|co|mot|cac|nhung|goc|so do|do lon|bang nhau|va|bang|la|thi|=|:)(?![a-z])\s*)*/.exec(T.slice(i))!;
        const j = i + w[0].length;
        const d = readDegrees(S, j);
        if (d) return { deg: d.v, end: d.end };
        const f = new RegExp(`^${FN}\\s*(?:cua no |cua goc do )?(?:=|bang|la)\\s*`).exec(T.slice(j));
        if (f) {
            const v = readValue(S, j + f[0].length, '\u0000');
            const x = v && degOf(fnOf(f[0]), v.v);
            if (v && x) return { deg: x, end: v.end };
        }
        const g = /^([αβγφθ])/.exec(S.slice(j));
        const s = g && symbolAngle(g[1]);
        if (g && s) {
            mark(s.at, s.end);
            return { deg: s.deg, end: j + 1 };
        }
        return null;
    };

    /** tên gọi của một đối tượng khi phải nhắc lại chủ ngữ ẩn */
    const say = (r: GRef): string => {
        const g = concrete(r);
        if (r.type === 'lateral') return 'Cạnh bên';
        if (r.type === 'latFace') return 'Mặt bên';
        if (r.type === 'baseEdge') return 'Cạnh đáy';
        return !g || g.type === 'base' ? 'Đáy' : g.type === 'line' ? g.a + g.b : g.type === 'plane' ? `(${g.pts.join('')})` : g.name;
    };
    /** mệnh đề nêu một giá trị làm tròn ("xấp xỉ 4,12", "bằng 1,28 (làm tròn đến hàng phần trăm)"): sai số cho phép và chỗ hết câu */
    const rounded = (at: number, end: number, eqs: Eq[]): { tol?: number; end: number } => {
        const b = blockOf(at);
        const ap = approx.find(([i]) => i >= at && i < end);
        const note = rounds.find((r) => r.at >= at && r.at < (b?.end ?? T.length) && (b || sent(r.at) <= at));
        const to = note && /^[\s,(]*$/.test(T.slice(end, note.at)) ? note.end : end;
        const value = S.slice(ap ? ap[1] : at, end);
        const last = [...value.matchAll(/\d+(?:[.,](\d+))?/g)].pop();
        // "≈ a√2", "4/3": dạng chính xác, không phải số làm tròn
        if ((!ap && !note) || !last || /[√π/]/.test(value)) return { end: to };
        const half = 0.5 * 10 ** -(note?.digits ?? (last[1] ?? '').length);
        const fn = new RegExp(FN).exec(T.slice(at, end));
        const e = eqs.find((x) => 'deg' in x) as { deg: number } | undefined;
        if (!fn || !e) return { tol: half, end: to };
        // "cos φ ≈ 0,33": sai số của giá trị lượng giác đổi ra sai số của góc
        const x = (e.deg * Math.PI) / 180;
        const v = { cos: Math.cos(x), sin: Math.sin(x), tan: Math.tan(x), cot: 1 / Math.tan(x) }[fnOf(fn[0])];
        const off = [v + half, v - half].map((w) => degOf(fnOf(fn[0]), w)).filter((d) => d > 0).map((d) => Math.abs(d - e.deg));
        return { ...(off.length ? { tol: Math.max(...off) } : {}), end: to };
    };
    const add = (at: number, end: number, eqs: Eq[], extra: Partial<Item> = {}) => {
        mark(at, end);
        const text = extra.text ?? orig(at, end);
        const claim = inClaim(at);
        if (claim || inProof(at)) {
            const r = rounded(at, end, eqs);
            asked.push([at, r.end]);
            const tol = r.tol === undefined ? {} : { tol: r.tol };
            const f = eqs.some((x) => 'deg' in x) ? new RegExp(FN).exec(T.slice(at, end)) : null;
            const fn = f ? { fn: fnOf(f[0]) } : {};
            if (eqs.length || extra.alts) goals.push({ at, text: extra.text ?? orig(at, r.end), eqs, ...(extra.alts ? { alts: extra.alts } : {}), ...tol, ...fn, ...(claim ? { label: blockOf(at)!.name } : {}) });
            return;
        }
        items.push({ at, end, eqs, ...extra, text });
    };
    const addCon = (at: number, end: number, list: PConstruction[], text = orig(at, end)) => {
        mark(at, end);
        for (const c of list) if (c) cons.push({ c, at, end, text });
    };
    const ask = (at: number, end: number, q: Omit<PQuestion, 'at' | 'text'> & { kind: PQuestion['kind'] }) => {
        mark(at, end);
        asked.push([at, end]);
        if (inClaim(at)) {
            loose.push({ q: { ...q, at, text: orig(at, end) } as PQuestion, at, end });
            return;
        }
        const key = JSON.stringify(q);
        if (questions.some((x) => JSON.stringify({ ...x, at: undefined, text: undefined }) === JSON.stringify({ ...JSON.parse(key), at: undefined, text: undefined }))) return;
        const text = orig(at, end);
        questions.push({ ...q, at, text: q.kind === 'dihedral' && /^\[/.test(text) ? `góc nhị diện ${text}` : text } as PQuestion);
    };

    // ------------------------------------------------------------ định nghĩa một điểm

    function defAt(i: number, want = 1): Def | null {
        let j = skip(i);
        const r = T.slice(j);
        let m: RegExpExecArray | null;

        if ((m = /^(?:cac )?trung diem(?![a-z])\s*/.exec(r))) {
            const nm = inline(j + m[0].length);
            const s = segList(eat(nm.end, /^(?:cua )?/), Math.max(want, nm.names.length));
            if (!s) return null;
            return { names: nm.names, end: s.end, prefs: ['M', 'N', 'P', 'I', 'K'], make: (ns) => ns.slice(-s.segs.length).map((name, k) => ({ kind: 'midpoint', name, a: s.segs[k][0], b: s.segs[k][1] })) };
        }
        if ((m = /^(?:cac )?(trong tam|truc tam)(?![a-z])\s*/.exec(r))) {
            const nm = inline(j + m[0].length);
            const p = polyList(nm.end, Math.max(want, nm.names.length));
            if (!p) return null;
            const ortho = m[1] === 'truc tam';
            return {
                names: nm.names,
                end: p.end,
                prefs: ortho ? ['H', 'K'] : ['G', 'I'],
                make: (ns) =>
                    ns
                        .slice(-p.polys.length)
                        .map((name, k): PConstruction => (ortho ? { kind: 'triCenter', name, which: 'ortho', pts: p.polys[k].slice(0, 3) as [string, string, string] } : { kind: 'centroid', name, pts: p.polys[k] }))
            };
        }
        if ((m = /^tam (?:(?:cua )?(?:duong tron )?|duong tron )(ngoai|noi) tiep\s*/.exec(r))) {
            const which = m[1] === 'ngoai' ? 'circum' : 'in';
            const nm = inline(j + m[0].length);
            const p = polyList(nm.end, 1);
            const pts = p?.polys[0] ?? (nb ? base : null);
            if (!pts) return null;
            const quad = pts.length > 3 && which === 'in';
            return {
                names: nm.names,
                end: p?.end ?? nm.end,
                prefs: which === 'circum' ? ['O', 'I'] : ['I', 'J'],
                make: (ns) => ns.slice(0, 1).map((name): PConstruction => (quad ? { kind: 'center', name, of: pts.join('') } : { kind: 'triCenter', name, which, pts: pts.slice(0, 3) as [string, string, string] }))
            };
        }
        if ((m = /^tam(?! giac)(?![a-z])\s*/.exec(r))) {
            if (/^tam (?:va |cua mat cau|mat cau)/.test(r)) return null;
            const nm = inline(j + m[0].length);
            const k = eat(nm.end, /^(?:cua )?(?:(?:hinh|khoi) (?:lap phuong|hop chu nhat|hop)) ?/);
            if (k !== nm.end && solid) {
                const q = new RegExp(`^(?:${NM}){4}\\.(?:${NM}){4}`).exec(T.slice(k));
                return { names: nm.names, end: k + (q ? q[0].length : 0), prefs: ['O', 'I'], make: (ns) => ns.slice(0, 1).map((name) => ({ kind: 'center', name, of: solid.labels.join('') })) };
            }
            const p = polyList(nm.end, Math.max(want, nm.names.length));
            if (!p) return null;
            return { names: nm.names, end: p.end, prefs: ['O', 'I'], make: (ns) => ns.slice(-p.polys.length).map((name, x) => ({ kind: 'center', name, of: p.polys[x].join('') })) };
        }
        if ((m = /^(?:cac )?giao(?: diem)?(?![a-z])\s*/.exec(r))) {
            const nm = inline(j + m[0].length);
            j = eat(nm.end, /^(?:cua )?(?:(?:hai|cac) )?/);
            const dc = /^duong cheo\s*/.exec(T.slice(skip(j)));
            const a = objAt(j);
            const s = a && /^\s*(?:,|va(?![a-z])|voi(?![a-z])|∩)\s*/.exec(T.slice(a.end));
            const b = a && s && objAt(a.end + s[0].length);
            if (a && b) {
                const ka = kindOf(a.ref),
                    kb = kindOf(b.ref);
                const la = concrete(a.ref),
                    lb = concrete(b.ref);
                if (!la || !lb || (ka === 'pl' && kb === 'pl') || ka === 'p' || kb === 'p') return null;
                const make = (ns: string[]): PConstruction[] => {
                    if (la.type === 'line' && lb.type === 'line') return [{ kind: 'intersect', name: ns[0], l1: [la.a, la.b], l2: [lb.a, lb.b] }];
                    const [l, p] = la.type === 'line' ? [la, lb] : [lb as { type: 'line'; a: string; b: string }, la];
                    return [{ kind: 'linePlane', name: ns[0], l: [l.a, l.b], plane: p }];
                };
                return { names: nm.names, end: b.end, prefs: ['O', 'I', 'E'], make };
            }
            if (dc) {
                // "giao điểm hai đường chéo (của hình vuông ABCD)"
                const p = polyList(skip(j) + dc[0].length, 1);
                const pts = p?.polys[0] ?? (nb >= 4 ? base : null);
                if (!pts) return null;
                return { names: nm.names, end: p?.end ?? skip(j) + dc[0].trimEnd().length, prefs: ['O', 'I'], make: (ns) => [{ kind: 'center', name: ns[0], of: pts.join('') }] };
            }
            return null;
        }
        if ((m = /^(?:cac )?hinh chieu(?: vuong goc)?(?![a-z])\s*/.exec(r))) {
            const nm = inline(j + m[0].length);
            j = eat(nm.end, /^(?:vuong goc )?(?:cua )?(?:(?:cac|hai|ba) )?(?:diem |dinh )?/);
            const ps = new RegExp(`^${NLIST}${END}`).exec(T.slice(j));
            if (!ps) return null;
            const P = namesOf(ps[0]);
            const q = /^\s*(?:len|tren|xuong)(?![a-z])\s*/.exec(T.slice(j + ps[0].length));
            if (!q) return null;
            const k = j + ps[0].length + q[0].length;
            const t = listAt(k, P.length > 1 && want === P.length ? P.length : Math.max(1, want, nm.names.length));
            if (!t) return null;
            const tg = t.refs.map(concrete);
            if (tg.some((x) => !x)) return null;
            return {
                names: nm.names,
                end: t.end,
                prefs: ['H', 'K', 'I'],
                make: (ns) => ns.slice(0, Math.max(tg.length, P.length)).map((name, x) => ({ kind: 'project', name, p: P[P.length > 1 ? x : 0], target: tg[tg.length > 1 ? x : 0]! }))
            };
        }
        if ((m = /^(?:cac )?(?:(?:diem|anh) )?doi xung(?![a-z])\s*/.exec(r))) {
            const nm = inline(j + m[0].length);
            const p = new RegExp(`^\\s*(?:(?:cua|voi) )?(?:diem )?(${NM})${END} qua `).exec(T.slice(nm.end));
            if (!p) return null;
            const k = nm.end + p[0].length;
            const d = /^(?:(?:cac|hai|ba|bon) )?(?:trung diem|tam|trong tam|giao)(?! giac)/.test(T.slice(skip(k))) ? defAt(k, want) : null;
            const many = d && want > 1 ? d.make(Array<string>(want).fill('?')).length : 1;
            if (d && many > 1) {
                const h = Array.from({ length: many }, (_, x) => d.names[x] ?? fresh(d.prefs));
                return { names: nm.names, end: d.end, prefs: [`${p[1][0]}'`, 'E'], make: (ns) => [...d.make(h), ...ns.slice(0, many).map((name, x): PConstruction => ({ kind: 'reflect', name, p: p[1], across: { type: 'point', name: h[x] } }))] };
            }
            if (d) {
                const h = d.names[0] ?? fresh(d.prefs);
                return { names: nm.names, end: d.end, prefs: [`${p[1][0]}'`, 'E'], make: (ns) => [...d.make([h]), { kind: 'reflect', name: ns[0], p: p[1], across: { type: 'point', name: h } }] };
            }
            const o = objAt(k);
            const x = o && concrete(o.ref);
            return o && x ? { names: nm.names, end: o.end, prefs: [`${p[1][0]}'`, 'E'], make: (ns) => [{ kind: 'reflect', name: ns[0], p: p[1], across: x }] } : null;
        }
        if ((m = /^chan (?:cua )?duong (?:cao|vuong goc)\s*/.exec(r))) {
            const nm = inline(j + m[0].length);
            const t = T.slice(nm.end);
            const a = new RegExp(`^\\s*(?:(?:ha|ke|dung|ve) )?(?:tu )?(?:diem |dinh )?(${NM})${END}\\s*(?:den|xuong|toi|len) `).exec(t);
            const o = a && objAt(nm.end + a[0].length);
            const x = o && concrete(o.ref);
            if (a && o && x) return { names: nm.names, end: o.end, prefs: ['H', 'K'], make: (ns) => [{ kind: 'project', name: ns[0], p: a[1], target: x }] };
            const b = new RegExp(`^\\s*(?:(?:ha|ke|dung|ve) )?(?:tu )?(?:dinh )?(${NM})${END}\\s*(?:cua )?(?:tam giac )((?:${NM}){3})${END}`).exec(t);
            if (b && namesOf(b[2]).includes(b[1])) {
                const [u, v] = namesOf(b[2]).filter((n) => n !== b[1]);
                return { names: nm.names, end: nm.end + b[0].length, prefs: ['H', 'K'], make: (ns) => [{ kind: 'project', name: ns[0], p: b[1], target: { type: 'line', a: u, b: v } }] };
            }
            return null;
        }
        // "điểm H thuộc cạnh AB", "một điểm nằm trên SC"
        m = new RegExp(`^(?:(?:mot|cac|hai) )?(?:diem )?(?:(${NLIST})${END}\\s*)?(?:(?:bat ky|bat ki|tuy y|di dong|thay doi|nam|o|thuoc) )*(?:thuoc|tren|o giua|giua)(?![a-z])\\s*`).exec(r);
        if (m) {
            const nm = m[1] ? namesOf(m[1]) : [];
            const s = segList(j + m[0].length, Math.max(want, nm.length));
            if (!s) return null;
            const free = /bat k|tuy y|di dong|thay doi/.test(m[0]);
            return {
                names: nm,
                end: s.end,
                prefs: ['H', 'M', 'K'],
                make: (ns) => ns.map((name, k) => ({ kind: 'ratio', name, a: s.segs[Math.min(k, s.segs.length - 1)][0], b: s.segs[Math.min(k, s.segs.length - 1)][1], k: NaN, text: '', ...(free ? { free } : {}) }))
            };
        }
        // "điểm H (là trung điểm …)", "đỉnh A"
        m = new RegExp(`^(?:diem |dinh )?(${NM})${END}`).exec(r);
        if (m) {
            const n = m[1];
            const la = /^\s*(?:,\s*(?:voi )?\S*\s*)?la (?:mot )?(?:diem )?/.exec(T.slice(j + m[0].length));
            const d = la && defAt(j + m[0].length + la[0].length);
            if (d) return { ...d, names: [n] };
            return { names: [n], end: j + m[0].length, prefs: [], make: () => [] };
        }
        return null;
    }

    /** chủ ngữ của "… là <định nghĩa>": "Gọi M, N lần lượt là" */
    const subject = (i: number): { names: string[]; start: number } | null => {
        const s = sent(i);
        const m = new RegExp(`(?:^|[^A-Za-z'\\d])(${NLIST})\\s+(?:(?:lan luot|tuong ung|theo thu tu|deu|cung) )*(?:la|chinh la) (?:(?:cac|mot|hai|ba) )?(?:diem )?$`).exec(T.slice(s, i));
        return m ? { names: namesOf(m[1]), start: s + m.index + m[0].indexOf(m[1]) } : null;
    };

    const baseNames = (g: Geo) => ('pl' in g && nb ? g.pl.every((n) => base.includes(n)) : false);

    // ------------------------------------------------------------ 0. khối, câu chứng minh
    if (solid) mark(solid.at, solid.end);
    if (solid?.also) mark(...solid.also);
    // "hình lập phương ABCD.A'B'C'D' (có) tâm O"
    const mid0 = solid?.top.length ? new RegExp(`^,? ?(?:co )?tam (?:la )?(${NM})${END}`).exec(T.slice(solid.end)) : null;
    if (solid && mid0 && !vertexSet.has(mid0[1])) addCon(solid.end, solid.end + mid0[0].length, [{ kind: 'center', name: mid0[1], of: solid.labels.join('') }], `${mid0[1]} là tâm của ${orig(solid.at, solid.end)}`);

    // ------------------------------------------------------------ 1. mặt phẳng được định nghĩa
    const planeNames = new Set([...T.matchAll(/\(([A-Z]|[αβγ])\)/g)].map((m) => m[0]));
    for (const m of each('mat phang(?![a-z])')) {
        const i = m.index;
        let j = i + m[0].length;
        const pre = /\(([A-Z]|[αβγ])\) la (?:mot )?$/.exec(T.slice(sent(i), i));
        let name = pre ? `(${pre[1]})` : '';
        const q = /^\s*(\((?:[A-Z]|[αβγ])\))/.exec(T.slice(j));
        if (q) {
            name = q[1];
            j += q[0].length;
        }
        const v = /^,?\s*(?:di qua|qua|chua|la mat phang (?:di )?qua)(?![a-z])\s*(?:(?:hai|ba|cac) )?/.exec(T.slice(j));
        if (!v || /^\s*(?:qua truc|di qua truc)/.test(T.slice(j))) continue;
        j += v[0].length;
        const pts = new RegExp(`^(?:(?:hai|ba|cac) )?(?:diem )?(${NLIST})${END}`).exec(T.slice(j));
        const line = pts ? null : objAt(j);
        let P: string[] = [];
        let end = j;
        if (pts) {
            P = namesOf(pts[1]);
            end = j + pts[0].length;
        } else if (line?.ref.type === 'line') {
            P = [line.ref.a, line.ref.b];
            end = line.end;
        } else continue;
        let def: PPlaneDef | null = P.length >= 3 ? { kind: 'points', pts: P } : null;
        const rel = /^(?:,| va|, va|,)?\s*(?:dong thoi )?(vuong goc|⊥|song song|∥)(?: voi)?(?![a-z])\s*/.exec(T.slice(end));
        if (!def && rel) {
            const perp = /vuong|⊥/.test(rel[1]);
            const l = listAt(end + rel[0].length, 2);
            const R = l?.refs.map(concrete) ?? [];
            const a = R[0];
            if (l && a) {
                if (P.length === 1) {
                    if (perp && a.type === 'line') def = { kind: 'perpLine', p: P[0], line: [a.a, a.b] };
                    else if (!perp && (a.type === 'plane' || a.type === 'base')) def = { kind: 'parallel', p: P[0], plane: a };
                    else if (!perp && a.type === 'line' && R[1]?.type === 'line') def = { kind: 'pointParallel', p: P[0], l1: [a.a, a.b], l2: [R[1].a, R[1].b] };
                } else if (P.length === 2) {
                    if (perp && (a.type === 'plane' || a.type === 'base')) def = { kind: 'linePerp', line: [P[0], P[1]], plane: a };
                    else if (!perp && a.type === 'line') def = { kind: 'lineParallel', line: [P[0], P[1]], par: [a.a, a.b] };
                }
                if (def) end = l.end;
            }
        }
        if (!def) continue;
        if (!name) {
            name = ['(P)', '(Q)', '(R)', '(α)'].find((x) => !planeNames.has(x)) ?? '(P1)';
            planeNames.add(name);
        }
        const at = pre ? i - pre[0].length : i;
        planeDefs.push({ name, def, text: orig(at, end) });
        mark(at, end);
        cutters.push({ at, end, ref: { type: 'named', name } });
    }

    // ------------------------------------------------------------ 1b. hình nón, hình trụ: dây cung, thiết diện không qua trục
    if (solid && disc) {
        const cone = solid.key === 'cone';
        const R = solid.rim;
        const OF = `(?: (?:cua )?(?:hinh|khoi|mat) (?:non|tru))?(?: (?:da cho|nay|do|tren|\\([A-Z]\\)))?`;
        const PL = `mat phang(?: (\\((?:[A-Z]|[αβγ])\\)))?,? (?:(?:thay doi|bat ky|luon|nao do|khong qua truc|khong di qua truc|va) )*`;
        const cuts = cone
            ? [...each(`${PL}(?:di )?(?:qua|chua) (?:dinh|${cS}${END})(?: ${cS}${END})?${OF}`), ...each(`thiet dien (?:di )?qua dinh(?: ${cS}${END})?${OF}`)]
            : [...each(`${PL}(?:song song|∥)(?: voi)? (?:truc|duong thang)?(?: ?(?:${cO}${cS}|${cS}${cO})${END})?${OF}`), ...each(`thiet dien song song voi truc${OF}`), ...each(`${PL}(?=cach truc)`)];
        const cut = cuts.filter((m) => !/qua truc/.test(T.slice(m.index + m[0].length, m.index + m[0].length + 12))).sort((x, y) => x.index - y.index)[0];
        const link = (at: number, end: number, list: PConstruction[], text?: string) => {
            if (end > at) return addCon(at, end, list, text);
            // các điểm nêu trong tên thiết diện: không có cụm từ riêng
            for (const c of list) cons.push({ c, at, end, text: '' });
        };
        if (R?.far) link(R.at, R.end, [{ kind: 'turn', name: R.far, p: rimTop, deg: NaN }]);
        else if ((R && R.pts.length > 1) || cut) {
            const b = R?.pts[1] ?? fresh(['B', 'C', 'D', 'M', 'N']);
            const tb = cone ? '' : (R?.top?.[1] ?? `${b}'`);
            if (tb && !used.has(tb)) {
                used.add(tb);
                given.push(tb);
            }
            const list: PConstruction[] = R?.axial ? [{ kind: 'reflect', name: b, p: rim, across: { type: 'point', name: cO } }] : [{ kind: 'turn', name: b, p: rim, deg: NaN }];
            if (R?.slant) {
                // hình chữ nhật không song song với trục: tâm là trung điểm của trục
                const I = fresh(['I', 'J', 'K']);
                const mid: PRef = { type: 'point', name: I };
                list.push({ kind: 'midpoint', name: I, a: cO, b: cS }, { kind: 'reflect', name: tb, p: rim, across: mid }, { kind: 'reflect', name: R.top![0], p: b, across: mid });
            } else if (!cone) list.push({ kind: 'shift', name: tb, p: b, from: rim, to: rimTop });
            cutPts = cone ? [cS, rim, b] : [rim, b, tb, R?.slant ? R.top![0] : rimTop];
            const pts = cutPlane();
            const from = cut ? cut.index : 0;
            const end = cut ? cut.index + cut[0].length : 0;
            const both = !!R && R.pts.length > 1;
            if (both) link(R.at, R.end, list);
            else link(from, end, list, orig(from, end));
            if (cut) {
                const name = cut[1];
                if (name && !planeDefs.some((d) => d.name === name)) {
                    planeDefs.push({ name, def: { kind: 'points', pts }, text: both ? orig(from, end) : '' });
                    planeNames.add(name);
                } else if (both) items.push({ at: from, end, eqs: [], text: orig(from, end) });
                mark(from, end);
                cutters.push({ at: from, end, ref: name ? { type: 'named', name } : { type: 'plane', pts } });
            }
        }
        if (cutPts.length) readCut(cone, cut ? cut.index : (R?.at ?? 0));
    }
    if (solid && isRound && solid.key !== 'cone-frustum') {
        // "(O; 5)", "S(O; 2a)": tâm và bán kính
        for (const m of each(`[A-Z]?\\((?:${cO})\\s*[;,]\\s*(?:[Rr] ?= ?)?`)) {
            const v = busy(m.index) ? null : readValue(S, m.index + m[0].length, 'a');
            const e = v && /^\s*\)/.exec(T.slice(v.end));
            if (v?.pow) usesA = true;
            if (v && e) add(m.index, v.end + e[0].length, [{ k: 'len', s: [cO, rim], v: v.v }]);
        }
        // "r = a", "h = 2a", "l = 5" đứng riêng sau khi đã nêu kí hiệu
        for (const m of each('(?:ban kinh |chieu cao |duong cao |duong sinh )?([Rrhl]) ?= ?')) {
            const s = m[1] === 'l' ? (solid.key === 'cone' ? [cS, rim] : null) : m[1] === 'h' ? (disc ? [cO, cS] : null) : [cO, rim];
            const v = busy(m.index) || !s || /[A-Za-z']/.test(T[m.index - 1] ?? ' ') ? null : readValue(S, m.index + m[0].length, 'a');
            if (v?.pow) usesA = true;
            if (v && !/tron|tuyen/.test(T.slice(Math.max(0, m.index - 24), m.index))) add(m.index, v.end, [{ k: 'len', s: s as [string, string], v: v.v }]);
        }
        // "hình trụ (T)", "của (N)": tên khối
        const own = new RegExp(`(?:hinh|khoi|mat) (?:non|tru|cau)(?: tron xoay)? (\\([A-Z]\\))`).exec(T)?.[1];
        if (solid.key === 'cone') for (const m of each(`(?:co )?dinh (?:la )?${cS}${END}`)) if (!busy(m.index)) mark(m.index, m.index + m[0].length);
        if (solid.rim?.top) {
            // "A, B cùng thuộc (O) và C, D cùng thuộc (O')"
            const two = `(?:(?:canh )?${SEG}|${NM}(?:, | va )${NM})${END} (?:(?:cung|la|day|cung|nam|cua|mot) )*(?:thuoc|tren|cua)?(?: (?:(?:duong|hinh) tron|day))*`;
            for (const m of each(`${two} ?\\(?${cO}(?:; ?[^)]*)?\\)?(?:,| va|, va) ${two} ?\\(?${cS}(?:; ?[^)]*)?\\)?`)) if (!busy(m.index)) mark(m.index, m.index + m[0].length);
            for (const m of each(`(?:co )?(?:hai canh )?${SEG}(?:,| va) ${SEG} (?:(?:lan luot|la|hai|cac) )*day cung (?:cua|tren) (?:hai )?(?:(?:duong|hinh) tron )?day`)) if (!busy(m.index)) mark(m.index, m.index + m[0].length);
            for (const m of each(`(?:canh )?${SEG}(?:(?:,| va) ${SEG})? khong (?:phai )?(?:la |song song voi )(?:duong sinh|truc)(?: cua (?:hinh|khoi) tru)?`)) if (!busy(m.index)) add(m.index, m.index + m[0].length, []);
        }
        if (own) for (const m of each(own.replace(/[()]/g, '\\$&'))) if (!busy(m.index)) mark(m.index, m.index + 3);
        for (const m of each(`(?:co )?(?:truc|duong cao) (?:la )?(?:${cO}${cS}|${cS}${cO})${END}(?=\\s*(?:,|\\.|;|va(?![a-z])|ban|$))`)) if (!busy(m.index)) mark(m.index, m.index + m[0].length);
    }
    if (solid?.key === 'sphere') readRing();
    /** mặt phẳng cắt mặt cầu theo một đường tròn: khoảng cách từ tâm, bán kính giao tuyến */
    function readRing() {
        const hit = /(?:cat|giao)[^.;]{0,60}?(?:duong|hinh) tron(?! lon)|(?:duong|hinh) tron (?:giao tuyen|\([A-Z]\))|giao tuyen|mat phang[^.;]{0,40}? cach (?:tam|[A-Z] )|thiet dien[^.;]{0,20}(?:duong|hinh) tron(?! lon)/.exec(T);
        if (!hit) return;
        const pl = /mat phang (\((?:[A-Z]|[αβγ])\))/.exec(T)?.[1] ?? /(\([PQRα]\))/.exec(T)?.[1] ?? '(P)';
        const H = new RegExp(`(?:duong|hinh) tron(?: \\([A-Z]\\))? (?:giao tuyen )?(?:co )?tam (${NM})${END}|(${NM}) la (?:hinh chieu|tam (?:cua )?duong tron)`).exec(T);
        const h = H?.[1] ?? H?.[2] ?? fresh(['H', 'I', 'K', 'J']);
        const M = fresh(['M', 'N', 'E', 'B']);
        planeNames.add(pl);
        planeDefs.push({ name: pl, def: { kind: 'perpLine', p: h, line: [cO, h] }, text: '' });
        ringAt = h;
        // tên điểm do đề đặt thì không phải tên của ứng dụng
        cons.push({ c: { kind: 'lift', name: h, p: cO, d: NaN }, at: hit.index, end: hit.index, text: '' }, { c: { kind: 'ring', name: M, o: cO, a: rim, h, plane: pl }, at: hit.index, end: hit.index, text: '' });
        const P = pl.replace(/[()]/g, '\\$&');
        const OF = `(?: (?:cua )?(?:mat|hinh|khoi) cau)?`;
        const O1 = `(?:(?:diem )?tam(?: ${cO}${END})?${OF}|${cO}${END})`;
        // khoảng cách từ tâm đến mặt phẳng
        for (const m of [...each(`(?:mat phang )?(?:${P} )?cach ${O1}(?: (?:mot )?(?:khoang|doan)(?: cach)?)?(?: (?:bang|la))?`), ...each(`khoang cach (?:tu|giua) ${O1} (?:den|toi|va) (?:mat phang )?(?:${P}|mat phang)(?: (?:bang|la|=))?`), ...each(`d ?\\( ?${cO} ?[;,] ?${P} ?\\)(?: ?(?:bang|la|=))?`), ...each(`${cO}${h}${END} ?(?:=|bang)`)]) {
            const v = busy(m.index) ? null : valueAt(m.index + m[0].length, 1, false);
            if (v) add(m.index, v.end, [{ k: 'len', s: [cO, h], v: v.v }]);
            else if (/^(?:khoang|d)/.test(m[0]) && !busy(m.index)) ask(m.index, m.index + m[0].length, { kind: 'distance', a: { type: 'point', name: cO }, b: { type: 'named', name: pl } } as never);
        }
        // bán kính, chu vi, diện tích của đường tròn giao tuyến
        const KEYW = '(ban kinh|duong kinh|chu vi|dien tich)';
        const CIR = `(?:(?:duong|hinh) tron(?: giao tuyen)?(?: \\([A-Z]\\))?|giao tuyen|thiet dien)(?: (?:do|nay|tao thanh|thu duoc|la duong tron))*`;
        const take = (at: number, end: number, w: string) => {
            const v = valueAt(end, w === 'dien tich' ? 2 : 1, false);
            if (v) {
                const r = w === 'ban kinh' ? v.v : w === 'duong kinh' ? v.v / 2 : w === 'chu vi' ? v.v / (2 * Math.PI) : Math.sqrt(v.v / Math.PI);
                add(at, v.end, [{ k: 'len', s: [h, M], v: r }]);
            } else if (w === 'ban kinh') ask(at, end, { kind: 'length', a: h, b: M } as never);
            else if (w === 'dien tich') ask(at, end, { kind: 'section', plane: { type: 'named', name: pl }, what: 'area' } as never);
        };
        for (const m of each(`${KEYW}(?: [rR])?(?: (?:cua )?${CIR})(?: (?:bang|la|=))?`)) if (!busy(m.index)) take(m.index, m.index + m[0].length, m[1]);
        for (const m of each(`(?:cat[^.;]{0,40}? )?(?:theo |la )?(?:(?:mot|giao tuyen|thiet dien|la) )*(?:duong|hinh) tron(?: (?:giao tuyen|\\([A-Z]\\)|tam ${h}))*,? (?:va )?(?:co )?${KEYW}(?: [rR])?(?: ?(?:bang|la|=))?`)) if (!busy(m.index)) take(m.index, m.index + m[0].length, m[1]);
        // phần còn lại của câu "(P) cắt mặt cầu theo một đường tròn"
        for (const m of each(`(?:mat phang )?(?:${P} )?(?:cat|giao)(?: voi)? (?:mat cau|hinh cau|khoi cau)?(?: \\([A-Z]\\))? ?(?:theo|la|duoc)? ?(?:(?:mot|giao tuyen|thiet dien|la) )*(?:duong|hinh) tron(?: (?:giao tuyen|\\([A-Z]\\)))*`)) mark(m.index, m.index + m[0].length);
    }
    /** hình dạng, kích thước của thiết diện; khoảng cách từ tâm (trục) đến mặt phẳng cắt */
    function readCut(cone: boolean, from: number) {
        const [p, q] = cone ? [cutPts[1], cutPts[2]] : [cutPts[0], cutPts[1]];
        const side: [string, string] = cone ? [cS, p] : [p, cutPts[3]];
        const chord: [string, string] = [p, q];
        const say1 = `(${cutPts.join('')})`;
        // "cắt đường tròn đáy theo dây cung (có) độ dài 2√5", "dây cung AB dài 6"
        for (const m of each(`(?:theo )?(?:mot )?day cung(?: (?:${p}${q}|${q}${p})${END})?(?: (?:co )?(?:do )?dai)?`)) {
            const v = busy(m.index) ? null : valueAt(m.index + m[0].length, 1, !/dai$/.test(m[0]));
            if (v) add(m.index, v.end, [{ k: 'len', s: chord, v: v.v }]);
        }
        const KIND = '(tam giac deu|tam giac vuong can|tam giac vuong|tam giac can|tam giac|hinh vuong|hinh chu nhat|tu giac)';
        for (const m of each('(?:thiet dien|(?:ta )?(?:thu duoc|nhan duoc|duoc)|theo)(?![a-z])')) {
            const i = m.index;
            if (busy(i) || i < from || /^thiet dien (?:di )?qua (?:truc|dinh)/.test(T.slice(i))) continue;
            let j = i + m[0].length;
            const g = new RegExp(`^(?: (?:cua|do|nay|tao thanh|thu duoc|nhan duoc|tuong ung|ta|duoc|voi|boi|(?:hinh|khoi|mat) (?:non|tru)|mat phang|\\((?:[A-Z]|[αβγ])\\)|khi do|la|co dang|mot|theo|thiet dien|giao tuyen)(?![a-z]))* ?(?:${KIND})?(?: \\(?((?:${NM}){3,4})${END}\\)?)?`).exec(T.slice(j))!;
            const kind = g[1] ?? '';
            // "Tính diện tích thiết diện": câu hỏi đọc ở mục 15
            const eqs: Eq[] = [];
            if (/deu/.test(kind)) eqs.push({ k: 'rel', s: chord, u: side, r: 1 });
            else if (/tam giac vuong/.test(kind)) eqs.push({ k: 'angle3', p: [p, cS, q], deg: 90 });
            else if (kind === 'hinh vuong') eqs.push({ k: 'rel', s: chord, u: side, r: 1 });
            let end = j + g[0].trimEnd().length;
            for (;;) {
                const a = /^(?:,| va|, va| voi)? ?(?:co )?(?:do dai )?(?:(?:cac|moi) )?(canh huyen|canh goc vuong|canh day|canh|dien tich|chu vi)(?: (?:deu|dai))?/.exec(T.slice(end));
                if (!a) break;
                const w = a[1];
                const v = valueAt(end + a[0].length, w === 'dien tich' ? 2 : 1, false);
                if (!v) break;
                if (w === 'dien tich') eqs.push({ k: 'area', pts: cutPts, v: v.v });
                else if (w === 'chu vi') {
                    const n = /deu/.test(kind) ? 3 : kind === 'hinh vuong' ? 4 : 0;
                    if (n) eqs.push({ k: 'len', s: chord, v: v.v / n });
                    else if (!cone) eqs.push({ k: 'sum', s: chord, u: side, v: v.v / 2 });
                    else break;
                } else eqs.push({ k: 'len', s: w === 'canh goc vuong' ? side : chord, v: v.v });
                end = v.end;
            }
            if (!eqs.length) {
                if (kind && m[0] !== 'theo') mark(i, end);
                continue;
            }
            add(i, end, eqs, /^(?:thiet dien|theo)/.test(m[0]) ? {} : { text: `Thiết diện là ${orig(end - T.slice(i, end).length + T.slice(i, end).search(new RegExp(KIND)), end)}` });
        }
        // "cách trục một khoảng bằng 1", "có khoảng cách đến tâm của đáy bằng a"
        for (const m of each('(?:co |va )*(?:cach (?:deu )?|khoang cach (?:den|toi) )(?=(?:diem |duong thang |mat phang )?(?:tam|truc|day|dinh|duong cao|[A-Z]))')) {
            const i = m.index;
            if (busy(i) || /khoang $/.test(T.slice(0, i)) || /(?:^|[^A-Za-z])[A-Z]'? $/.test(T.slice(Math.max(0, i - 3), i))) continue;
            const o = objAt(i + m[0].length);
            const g = o && geo(o.ref);
            const k = o && /^\s*(?:(?:mot )?(?:khoang|doan)(?: cach)?)?(?: (?:bang|la|=|dai))?/.exec(T.slice(o.end));
            const v = o && k && valueAt(o.end + k[0].length, 1, false);
            if (!g || !v || kindOf(o.ref) === 'pl') continue;
            add(i, v.end, [{ k: 'dist', a: g, b: { pl: cutPlane() }, v: v.v }], { text: `${say1} ${orig(i, v.end)}` });
        }
    }

    // ------------------------------------------------------------ 2. hình chiếu của đỉnh
    for (const m of each('hinh chieu(?: vuong goc)?(?![a-z])')) {
        const i = m.index;
        if (busy(i)) continue;
        const sub = subject(i);
        if (sub) {
            const d = defAt(i, sub.names.length);
            const list = d?.make(sub.names) ?? [];
            if (d && list.length) addCon(sub.start, d.end, list);
            continue;
        }
        const pre = T.slice(sent(i), i);
        const own = new RegExp(`(?:^|[^A-Za-z'\\d])(${NM}) co $`).exec(pre);
        let P: string, target: PRef | null, end: number, nm: string[];
        let at = i;
        if (own) {
            P = own[1];
            at = i - own[0].length + own[0].indexOf(own[1]);
            const q = /^\s*(?:vuong goc )?(?:len|tren|xuong)(?![a-z])\s*/.exec(T.slice(i + m[0].length));
            const o = q && objAt(i + m[0].length + q[0].length);
            if (!o) continue;
            target = concrete(o.ref);
            end = o.end;
            nm = [];
        } else {
            const d = defAt(i);
            const c = d?.make(['?'])[0];
            if (!d || c?.kind !== 'project') continue;
            P = c.p;
            target = c.target;
            end = d.end;
            nm = d.names;
        }
        const g = target && geo(target);
        if (!g || !target) continue;
        const la = /^\s*,?\s*(?:(?:chinh )?la|trung(?: voi)?|nam tren|thuoc)(?![a-z])\s*(?:voi )?/.exec(T.slice(end));
        const onEdge = la && /nam tren|thuoc/.test(la[0]);
        const d = la && defAt(end + (onEdge ? la[0].search(/nam|thuoc/) : la[0].length));
        if (!d) {
            if (nm.length) addCon(at, end, [{ kind: 'project', name: nm[0], p: P, target }]);
            continue;
        }
        const F = nm[0] ?? d.names[0] ?? fresh(d.prefs.length ? ['H', ...d.prefs] : ['H']);
        const list = d.make([F]);
        addCon(at, d.end, list, '');
        const eq: Eq = 'l' in g ? { k: 'is', name: F, c: { kind: 'project', name: F, p: P, target } } : { k: 'perp', a: { l: [P, F] }, b: g };
        add(at, d.end, [eq]);
    }

    // ------------------------------------------------------------ 3. giao điểm "… cắt … tại …"
    for (const m of each('cat(?: nhau)?(?![a-z])')) {
        const i = m.index;
        if (busy(i)) continue;
        const prev = [...cutters].reverse().find((c) => c.end <= i && c.at >= sent(i) - 1);
        const near = before(i);
        // "(P) chứa AM và song song với BD cắt SB tại E": BD thuộc phần xác định (P), chủ ngữ là (P)
        const direct = near && prev && near.start >= prev.at && near.start < prev.end ? null : near;
        if (/nhau/.test(m[0])) {
            const n = /^\s*(?:tai|o) (?:diem )?/.exec(T.slice(i + m[0].length));
            const nm = n && nameList(i + m[0].length + n[0].length);
            const two = LISTB.exec(T.slice(sent(i), i));
            const a = two && objAt(sent(i) + two.index + two[0].indexOf(two[1]));
            const s = a && /^\s*(?:,|va)\s*/.exec(T.slice(a.end));
            const b = a && s && objAt(a.end + s[0].length);
            if (nm && a?.ref.type === 'line' && b?.ref.type === 'line') addCon(a.start, nm.end, [{ kind: 'intersect', name: nm.names[0], l1: [a.ref.a, a.ref.b], l2: [b.ref.a, b.ref.b] }]);
            continue;
        }
        const who = direct && !(direct.refs[0].type === 'point') ? { ref: direct.refs[direct.refs.length - 1], start: direct.start } : prev ? { ref: prev.ref, start: i } : null;
        if (!who) continue;
        const l = listAt(i + m[0].length);
        const n = l && /^\s*,?\s*(?:lan luot |theo thu tu )?(?:tai|o) (?:(?:cac|lan luot) )?(?:diem )?/.exec(T.slice(l.end));
        const nm = l && n && nameList(l.end + n[0].length);
        if (!l || !nm) continue;
        const a = concrete(who.ref);
        const out: PConstruction[] = [];
        l.refs.forEach((r, k) => {
            const b = concrete(r);
            const name = nm.names[k];
            if (!a || !b || !name || vertexSet.has(name)) return;
            if (a.type === 'line' && b.type === 'line') out.push({ kind: 'intersect', name, l1: [a.a, a.b], l2: [b.a, b.b] });
            else if (a.type === 'line') out.push({ kind: 'linePlane', name, l: [a.a, a.b], plane: b });
            else if (b.type === 'line') out.push({ kind: 'linePlane', name, l: [b.a, b.b], plane: a });
        });
        if (out.length) addCon(who.start, nm.end, out);
        cutters.push({ at: who.start, end: nm.end, ref: who.ref });
    }

    // "đáy có tâm O và cạnh bằng a"
    if (nb)
        for (const m of each(`day,? (?:co )?tam (?:la )?(${NM})${END}`)) if (!busy(m.index) && !vertexSet.has(m[1])) addCon(m.index, m.index + m[0].length, [{ kind: 'center', name: m[1], of: base.join('') }], `${m[1]} là tâm của đáy`);

    // ------------------------------------------------------------ 4. điểm phụ
    for (const m of each(`(?:cac )?(?:trung diem|trong tam|truc tam|tam(?! giac)|giao diem|(?:diem |anh )?doi xung|chan (?:cua )?duong (?:cao|vuong goc))(?![a-z])`)) {
        const i = m.index;
        if (busy(i)) continue;
        const sub = subject(i);
        // "hình thoi tâm O": phần hình dạng đọc
        if (!sub && /tam$/.test(m[0]) && /(?:hinh vuong|hinh thoi|hinh chu nhat|hinh binh hanh|deu|(?:[A-Z]'?\d?){3,8}),? $/.test(T.slice(sent(i), i))) continue;
        const d = defAt(i, sub?.names.length ?? 1);
        if (!d) continue;
        const names = sub?.names ?? d.names;
        const neu = names.filter((n) => !vertexSet.has(n));
        if (!names.length) continue;
        if (neu.length === names.length) addCon(sub?.start ?? i, d.end, d.make(names));
        else {
            // điểm đã là đỉnh của khối: thành dữ kiện
            const list = d.make(names);
            add(sub?.start ?? i, d.end, list.filter((c) => vertexSet.has(c.name)).map((c): Eq => ({ k: 'is', name: c.name, c })));
            for (const c of list) if (!vertexSet.has(c.name)) cons.push({ c, at: i, end: d.end, text: '' });
        }
    }
    for (const m of each('(?:thuoc|tren|nam giua)(?![a-z])')) {
        const i = m.index;
        if (busy(i)) continue;
        const s = sent(i);
        const pre = new RegExp(`(?:^|[^A-Za-z'\\d])(${NLIST})\\s+(?:(?:lan luot|tuong ung|theo thu tu) )*(?:la )?(?:(?:cac|mot|hai) )?(?:diem )?(?:(?:bat ky|bat ki|tuy y|di dong|thay doi|nam|o) )*$`).exec(T.slice(s, i));
        if (pre) {
            const names = namesOf(pre[1]);
            const sg = segList(i + m[0].length, names.length);
            if (!sg || names.some((n) => vertexSet.has(n))) continue;
            const free = /bat k|tuy y|di dong|thay doi/.test(pre[0]);
            addCon(s + pre.index + pre[0].indexOf(pre[1]), sg.end, names.map((name, k) => {
                const [a, b] = sg.segs[Math.min(k, sg.segs.length - 1)];
                return { kind: 'ratio', name, a, b, k: NaN, text: '', ...(free ? { free } : {}) };
            }));
            continue;
        }
        // "Trên các cạnh SA, SB lần lượt lấy các điểm M, N"
        const sg = segList(i + m[0].length, 6);
        const q = sg && /^\s*,?\s*(?:ta )?(?:lan luot )?(?:lay|cho|goi|co)(?![a-z])\s*/.exec(T.slice(sg.end));
        const nm = sg && q && nameList(sg.end + q[0].length);
        if (sg && nm && !nm.names.some((n) => vertexSet.has(n)))
            addCon(i, nm.end, nm.names.map((name, k) => {
                const [a, b] = sg.segs[Math.min(k, sg.segs.length - 1)];
                return { kind: 'ratio', name, a, b, k: NaN, text: '' };
            }));
    }
    for (const m of each(`(?:(${NM}) = )?\\(?(${SEG})\\)? ∩ (\\((?:${NM}){3,8}\\)|${SEG}${END})(?: = (?:\\{\\s*)?(${NM})${END}\\}?)?`)) {
        const name = m[1] ?? m[4];
        if (busy(m.index) || !name || vertexSet.has(name)) continue;
        const a = namesOf(m[2]),
            b = namesOf(m[3]);
        addCon(m.index, m.index + m[0].length, [b.length === 2 ? { kind: 'intersect', name, l1: [a[0], a[1]], l2: [b[0], b[1]] } : { kind: 'linePlane', name, l: [a[0], a[1]], plane: { type: 'plane', pts: b } }]);
    }
    // đường cao, trung tuyến của tam giác: "AH là đường cao của tam giác SAB", "đường cao AH của tam giác SAB"
    for (const m of each(`(?:(${SEG}) la )?(?:duong )?(cao|trung tuyen)(?![a-z])(?: (${SEG})${END})?(?: la)?\\s*(?:(?:cua|trong) )?(?:tam giac )((?:${NM}){3})${END}`)) {
        const sg = namesOf(m[1] ?? m[3] ?? '');
        const tri = namesOf(m[4]);
        if (busy(m.index) || sg.length !== 2) continue;
        const [v, h] = tri.includes(sg[0]) ? sg : [sg[1], sg[0]];
        const [p, q] = tri.filter((n) => n !== v);
        if (!tri.includes(v) || vertexSet.has(h) || !p || !q) continue;
        addCon(m.index, m.index + m[0].length, [m[2] === 'cao' ? { kind: 'project', name: h, p: v, target: { type: 'line', a: p, b: q } } : { kind: 'midpoint', name: h, a: p, b: q }]);
    }
    // vectơ SM = 2 vectơ MA
    for (const m of each(`vecto (${SEG})${END}\\s*=\\s*(-)?\\s*`)) {
        const j = m.index + m[0].length;
        const c = readValue(S, j, '\u0000');
        const q = new RegExp(`^\\s*[·*]?\\s*vecto (${SEG})${END}`).exec(T.slice(c ? c.end : j));
        if (busy(m.index) || !q) continue;
        const k = (c?.v ?? 1) * (m[2] ? -1 : 1);
        const [x1, y1] = namesOf(m[1]),
            [x2, y2] = namesOf(q[1]);
        const end = (c ? c.end : j) + q[0].length;
        const put = (name: string, a: string, b: string, r: number) => {
            for (let i = cons.length - 1; i >= 0; i--) if (cons[i].c.name === name && cons[i].c.kind === 'ratio') cons.splice(i, 1);
            if (!vertexSet.has(name)) addCon(m.index, end, [{ kind: 'ratio', name, a, b, k: r, text: orig(m.index, end) }]);
        };
        // XM = k·MY → XM = k/(1+k)·XY;  XM = k·XY
        if (y1 === x2) put(y1, x1, y2, k / (1 + k));
        else if (x1 === x2) put(y1, x1, y2, k);
        else if (x1 === y2 && !vertexSet.has(x1)) put(x1, y1, x2, k / (k - 1) || 0);
        else if (y1 === y2 && !vertexSet.has(y1)) put(y1, x1, x2, k / (k - 1) || 0);
    }

    // ------------------------------------------------------------ 5. mặt cầu ngoại tiếp, nội tiếp
    const THING = /^\s*(?:cua )?(?:(?:chiec|cai|khoi|toan bo) )*(?:kim tu thap|be(?: (?:nuoc|ca|boi))?|thung|hop(?: (?:qua|sua|dung))?|binh|coc|ly|lon|vat the|chi tiet|leu|cot|ngoi nha|can nha|gac)(?![a-z])(?: (?:do|nay|tren|noi tren|da cho))?/;
    const solidAt = (i: number): { of: PRef | null; end: number } => {
        // "khối đa diện lồi có các đỉnh là các điểm A, B, C, M, N, P"
        const v = new RegExp(`^\\s*(?:cua )?(?:(?:khoi|hinh) )?(?:da dien |khoi |hinh )?(?:loi )?(?:co |voi )?(?:cac )?dinh (?:la )?(?:cac )?(?:diem )?(${NLIST})${END}`).exec(T.slice(i));
        if (v && namesOf(v[1]).length > 3) return { of: { type: 'solid', name: namesOf(v[1]).join('') }, end: i + v[0].length };
        const thing = THING.exec(T.slice(i));
        if (thing) return { of: null, end: i + thing[0].length };
        const m = new RegExp(`^\\s*(?:cua )?(?:(?:hinh|khoi) )?(?:chop|tu dien|lang tru|hop chu nhat|hop|lap phuong|da dien|non|tru)?(?: (?:deu|tam giac|tu giac|luc giac|dung|cut|tron xoay|co dinh))*\\s*((?:${NM}){1,8}(?:\\.(?:${NM}){1,8})?${END})?(?: (?:da cho|nay|do|noi tren|tren))?`).exec(T.slice(i))!;
        const nm = m[1];
        const ns = nm ? namesOf(nm) : [];
        const main = !ns.length || (solid && sameSet(ns, solid.labels));
        return { of: main || ns.length < 4 ? null : { type: 'solid', name: nm }, end: i + m[0].length };
    };
    let ballNamed: 'circum' | 'in' | null = null;
    for (const m of each('(?:mat|khoi|hinh) cau(?: \\([A-Z]\\))?(?: co)? (ngoai tiep|noi tiep|di qua (?:tat ca )?(?:cac |bon |nam )?(?:dinh|diem))(?![a-z])')) {
        const i = m.index;
        if (busy(i)) continue;
        const which = m[1] === 'noi tiep' ? 'in' : 'circum';
        ballNamed = which;
        const to = solidAt(i + m[0].length);
        const pre = /(?:(tam va )?(ban kinh)(?: R)?|(dien tich)(?: S)?|(the tich)(?: V)?)(?: cua)? $/.exec(T.slice(sent(i), i));
        const post = /^\s*(?:co )?(ban kinh)(?: R)?/.exec(T.slice(to.end));
        const at = pre ? i - pre[0].length : i;
        const end = post && !pre ? to.end + post[0].length : to.end;
        const what = pre?.[3] ? 'area' : pre?.[4] ? 'volume' : 'radius';
        const v = pre || post ? valueAt(end, what === 'area' ? 2 : what === 'volume' ? 3 : 1) : null;
        if (v) {
            const R = what === 'radius' ? v.v : what === 'area' ? Math.sqrt(v.v / (4 * Math.PI)) : Math.cbrt((3 * v.v) / (4 * Math.PI));
            if (which === 'circum' && !to.of) add(at, v.end, [{ k: 'circumR', v: R }]);
        } else if (pre || post) ask(at, eat(end, /^(?:bang|la)(?![a-z])/), { kind: 'sphere', which, what, of: to.of } as never);
        else mark(i, to.end);
    }
    const ball = (what: 'radius' | 'area' | 'volume', at: number, end: number) => {
        if (ballNamed) ask(at, end, { kind: 'sphere', which: ballNamed, what, of: null } as never);
    };

    // ------------------------------------------------------------ 6. khoảng cách
    const distGiven = (a: GRef, b: GRef, at: number, end: number) => {
        const v = valueAt(end, 1);
        const A = geo(a),
            B = geo(b);
        if (v && A && B) add(at, v.end, [{ k: 'dist', a: A, b: B, v: v.v }]);
        else {
            const p = concrete(a),
                q = concrete(b);
            if (p && q && !v) ask(at, end, { kind: 'distance', a: p, b: q } as never);
            const r = inClaim(at) ? new RegExp(`^\\s*(?:bang|la|=)\\s*(?:do dai )?(?:(?:doan thang|doan|duong cao|canh) )?(${SEG})${END}`).exec(T.slice(end)) : null;
            if (r) {
                const n = namesOf(r[1]);
                ask(end + r[0].length - r[1].length, end + r[0].length, { kind: 'length', a: n[0], b: n[1] } as never);
            }
        }
    };
    for (const m of each('khoang cach(?: ngan nhat)?(?: [dh])?(?: (tu|giua))(?![a-z])\\s*')) {
        const i = m.index;
        if (busy(i)) continue;
        let j = i + m[0].length;
        const two = /^(?:hai )?(?:mat phang )?(?:mat )?day(?! ?[A-Z(])(?: (?:cua )?(?:(?:hinh|khoi) )?(?:tru|lang tru|hop|chop cut|non cut)(?: (?:da cho|nay|do))?)?/.exec(T.slice(j));
        if (two && solid && (solid.top.length || solid.key === 'cylinder' || solid.key === 'cone-frustum')) {
            const end = j + two[0].length;
            const v = valueAt(end, 1);
            if (v) add(i, v.end, isRound ? [{ k: 'len', s: [cO, cS], v: v.v }] : [{ k: 'param', key: 'h', v: v.v }]);
            else ask(i, end, { kind: 'height' } as never);
            continue;
        }
        const opp = /^(?:hai |cac )?canh doi(?: dien)?(?: nhau)?(?: (?:cua )?(?:(?:hinh|khoi) )?tu dien(?: deu)?(?: (?:do|nay|da cho|tren))?)?/.exec(T.slice(j));
        if (opp && solid && solid.labels.length === 4) {
            const L = solid.labels;
            distGiven({ type: 'line', a: L[0], b: L[1] }, { type: 'line', a: L[2], b: L[3] }, i, j + opp[0].length);
            continue;
        }
        // "từ trung điểm M của AB đến…", "từ trọng tâm tam giác SAB đến…"
        const d = /^(?:diem |cac )?(?:trung diem|trong tam|truc tam|tam(?! giac)|chan duong|giao diem)/.test(T.slice(j)) ? defAt(j) : null;
        let a: GRef | null = null;
        if (d) {
            const n = d.names[0] ?? fresh(d.prefs);
            if (!vertexSet.has(n) && !cons.some((c) => c.c.name === n)) addCon(j, d.end, d.make([n]));
            a = { type: 'point', name: n };
            j = d.end;
        } else {
            const o = objAt(j);
            if (!o) continue;
            a = o.ref;
            j = o.end;
        }
        const s = /^\s*(?:den|toi|xuong|va|voi|,)(?![a-z])\s*/.exec(T.slice(j));
        const l = s && m[1] === 'tu' ? listAt(j + s[0].length, 4, /^\s*(?:lan luot|tuong ung|theo thu tu|cung|deu)(?![a-z])/) : null;
        if (l && l.refs.length > 1) {
            const each1 = /^\s*(?:(?:lan luot|tuong ung|theo thu tu)(?: (?:la|bang))?|(?:bang|la) (?:lan luot|tuong ung))\s*/.exec(T.slice(l.end));
            const vs: Val[] = [];
            for (let k = each1 ? l.end + each1[0].length : -1; k >= 0 && vs.length < l.refs.length; ) {
                const v = readValue(S, k, 'a');
                if (!v) break;
                vs.push(v);
                const q = new RegExp(`^${SEP}`).exec(T.slice(v.end));
                k = q ? v.end + q[0].length : -1;
            }
            const A = geo(a),
                Bs = l.refs.map(geo);
            const one = each1 ? null : valueAt(l.end, 1);
            if (A && Bs.every(Boolean) && (one || vs.length === l.refs.length)) {
                if (vs.some((v) => v.pow > 0)) usesA = true;
                add(i, one?.end ?? vs[vs.length - 1].end, Bs.map((B, k): Eq => ({ k: 'dist', a: A, b: B!, v: (one ?? vs[k]).v })));
                continue;
            }
            if (!each1 && !one && l.refs.every(concrete)) {
                for (const r of l.refs) ask(i, l.end, { kind: 'distance', a: concrete(a)!, b: concrete(r)! } as never);
                continue;
            }
        }
        const b = s && objAt(j + s[0].length);
        if (b) distGiven(a, b.ref, i, b.end);
    }
    for (const m of each('d\\s*\\(')) {
        if (busy(m.index)) continue;
        const a = objAt(m.index + m[0].length);
        const s = a && /^\s*[,;]\s*/.exec(T.slice(a.end));
        const b = a && s && objAt(a.end + s[0].length);
        const e = b && /^\s*\)/.exec(T.slice(b.end));
        if (a && b && e) distGiven(a.ref, b.ref, m.index, b.end + e[0].length);
    }
    for (const m of each(`(${NM}) cach (?:deu )?`)) {
        if (busy(m.index)) continue;
        const l = listAt(m.index + m[0].length);
        const v = l && /^\s*(?:mot )?khoang(?: cach)?/.exec(T.slice(l.end));
        const x = l && v && valueAt(l.end + v[0].length, 1, false);
        const A: GRef = { type: 'point', name: m[1] };
        if (l && x) add(m.index, x.end, l.refs.map((r): Eq => ({ k: 'dist', a: geo(A)!, b: geo(r)!, v: x.v })).filter((e) => 'b' in e && !!e.b));
        else if (/deu/.test(m[0]) && l && l.refs.length > 1 && l.refs.every((r) => r.type === 'point')) {
            const R = l.refs as { type: 'point'; name: string }[];
            add(m.index, l.end, R.slice(1).map((r) => ({ k: 'rel', s: [m[1], r.name], u: [m[1], R[0].name], r: 1 })));
        }
    }

    // ------------------------------------------------------------ 7. góc
    const angleGiven = (a: GRef, b: GRef, at: number, end: number, fn: Trig | undefined, sym: string | null) => {
        const A = geo(a),
            B = geo(b);
        const p = concrete(a),
            q = concrete(b);
        if (!p || !q) return;
        const ok = kindOf(a) !== 'p' && kindOf(b) !== 'p';
        if (!ok) return;
        let deg: number | null = null,
            stop = end;
        if (fn) {
            const v = valueAt(end, 1);
            if (v) [deg, stop] = [degOf(fn, v.v), v.end];
        } else {
            const v = angleAt(end);
            if (v) [deg, stop] = [v.deg, v.end];
            else if (sym) {
                const s = symbolAngle(sym);
                if (s) {
                    deg = s.deg;
                    mark(s.at, s.end);
                } else {
                    const f = new RegExp(`(${FN})\\s*(?:cua )?(?:goc )?${sym}`).exec(T);
                    if (f) {
                        fn = fnOf(f[1]);
                        mark(f.index, f.index + f[0].length);
                    }
                }
            }
        }
        if (deg !== null && Number.isFinite(deg)) {
            if (A && B) add(at, stop, [{ k: 'angle', a: A, b: B, deg }]);
        } else ask(at, end, { kind: 'angle', a: p, b: q, ...(fn ? { fn } : {}) } as never);
    };
    for (const m of each(`(?:(${FN})\\s*(?:cua )?)?(?:(?:so do|gia tri)(?: cua)? )?goc(?![a-z])\\s*`)) {
        const i = m.index;
        if (busy(i)) continue;
        const fn = m[1] ? fnOf(m[1]) : undefined;
        let j = i + m[0].length;
        const sm = /([αβγφθ])\s*(?:la|=|:)\s*(?:so do (?:cua )?)?$/.exec(T.slice(sent(i), i));
        // góc nhị diện [S, BC, A], có khi nhiều góc một lúc: "các góc nhị diện sau: a) [S, BC, A]; b) [B, SA, C]"
        const ND = `[[(]\\s*(${NM})\\s*[,;]\\s*(${SEG})\\s*[,;]\\s*(${NM})\\s*[\\])]`;
        const nd = new RegExp(`^(?:phang )?(?:cua )?(?:goc )?nhi dien\\s*(?:canh ${SEG}\\s*)?(?:sau(?: day)?\\s*)?:?\\s*(?:${ITEM.source}\\s*)?${ND}`).exec(T.slice(j));
        if (nd) {
            let at = i,
                end = j + nd[0].length;
            for (let q: RegExpExecArray | null = nd; q; ) {
                const [u, v] = namesOf(q[2]);
                const val = fn ? null : angleAt(end);
                const vf = fn ? valueAt(end, 1) : null;
                if (val || vf) add(at, val?.end ?? vf!.end, [{ k: 'dihedral', e: [u, v], p: q[1], q: q[3], deg: val?.deg ?? degOf(fn!, vf!.v) }]);
                else ask(at, end, { kind: 'dihedral', edge: [u, v], p: q[1], q: q[3], ...(fn ? { fn } : {}) } as never);
                end = val?.end ?? vf?.end ?? end;
                const next: RegExpExecArray | null = new RegExp(`^\\s*(?:[,;.]|va(?![a-z]))*\\s*(?:va )?(?:${ITEM.source}\\s*)?(?=[[(])${ND}`).exec(T.slice(end));
                if (next) {
                    at = end + next[0].search(/[[(]/);
                    end += next[0].length;
                }
                q = next;
            }
            continue;
        }
        // góc giữa hai đối tượng
        const g = /^(?:(?:duoc )?(?:tao|hop|lap)(?: thanh)? )?(?:giua|boi)(?![a-z])\s*/.exec(T.slice(j)) ?? /^\(\s*(?=[(A-Z])/.exec(T.slice(j));
        if (g) {
            const par = g[0][0] === '(';
            j += g[0].length;
            const a = objAt(j);
            const s = a && /^\s*(?:va|voi|,|;)(?![a-z])\s*/.exec(T.slice(a.end));
            const b = a && s && objAt(a.end + s[0].length);
            if (!a || !b) {
                // hai mặt bên kề nhau
                const kb = a && a.plural && a.ref.type === 'latFace' && /^\s*(ke nhau|lien tiep|doi dien)/.exec(T.slice(a.end));
                if (a && kb && nb) {
                    const f = kb[1] === 'doi dien' ? latFace(2 % nb) : latFace(1);
                    if (f) angleGiven({ type: 'latFace' }, { type: 'plane', pts: f }, i, a.end + kb[0].length, fn, null);
                }
                continue;
            }
            const e = par ? (/^\s*\)/.exec(T.slice(b.end))?.[0].length ?? -1) : 0;
            if (e >= 0) angleGiven(a.ref, b.ref, i, b.end + e, fn, sm?.[1] ?? null);
            continue;
        }
        // góc ABC, góc A
        const t3 = new RegExp(`^(?:o dinh |tai dinh )?((?:${NM}){3})${END}`).exec(T.slice(j));
        if (t3) {
            const p = namesOf(t3[1]) as [string, string, string];
            let end = j + t3[0].length;
            const v0 = fn ? null : angleAt(end);
            // "góc ABC = góc BAD = 90°", "các góc SAB, SAC bằng 90°"
            const chain = [p];
            for (let e = end; !fn && !v0; ) {
                const q = new RegExp(`^\\s*(?:=|,|va(?![a-z]))\\s*(?:goc )?((?:${NM}){3})${END}`).exec(T.slice(e));
                if (!q) break;
                chain.push(namesOf(q[1]) as [string, string, string]);
                e += q[0].length;
                if (angleAt(e)) end = e;
            }
            const v = v0 ?? (fn ? null : angleAt(end));
            if (v && !v0) {
                add(i, v.end, chain.map((x) => ({ k: 'angle3', p: x, deg: v.deg })));
                continue;
            }
            const f = fn ? valueAt(end, 1) : null;
            if (v || f) add(i, v?.end ?? f!.end, [{ k: 'angle3', p, deg: v?.deg ?? degOf(fn!, f!.v) }]);
            else ask(i, end, { kind: 'angle3', pts: p, ...(fn ? { fn } : {}) } as never);
            continue;
        }
        // "góc ở đỉnh của mặt bên bằng 60°", "các góc phẳng ở đỉnh S đều bằng 60°"
        const ap = solid?.apex && nb ? new RegExp(`^(?:phang )?(?:o|tai) dinh(?: ${solid.apex}${END})?(?: (?:cua )?(?:(?:cac|moi|mot) )?mat ben)?`).exec(T.slice(j)) : null;
        const av = ap && ap[0].length > 'o dinh'.length && angleAt(j + ap[0].length);
        if (ap && av) {
            const faces = Array.from({ length: solid!.regular ? 1 : nb }, (_, k) => latFace(k)!);
            add(i, av.end, faces.map(([s0, x, y]) => ({ k: 'angle3', p: [x, s0, y], deg: av.deg })));
            continue;
        }
        const t1 = new RegExp(`^(?:o dinh |tai dinh |tai |o )?(${NM})${END}`).exec(T.slice(j));
        if (t1 && base.includes(t1[1])) {
            const k = base.indexOf(t1[1]);
            const v = angleAt(j + t1[0].length);
            if (v) add(i, v.end, [{ k: 'angle3', p: [base[(k + 1) % nb], t1[1], base[(k + nb - 1) % nb]], deg: v.deg }]);
        }
    }
    // "SC tạo với đáy một góc 45°", "SB và (ABC) hợp với nhau góc 60°"
    for (const m of each('(?:tao|hop|lap)(?: thanh)? voi(?![a-z])\\s*')) {
        const i = m.index;
        if (busy(i)) continue;
        const j = i + m[0].length;
        const nhau = /^nhau(?![a-z])/.exec(T.slice(j));
        const b = nhau ? null : objAt(j);
        if (!nhau && !b) continue;
        const oEnd = nhau ? j + nhau[0].length : b!.end;
        const g = /^\s*(?:(?:mot|cac|nhung) )?goc(?![a-z])/.exec(T.slice(oEnd));
        if (!g) continue;
        const v = angleAt(oEnd + g[0].length);
        let sub = before(i);
        // "SC = a√3 và tạo với đáy góc 30°"
        const carry = new RegExp(`(?:^|[^A-Za-z'\\d])(${SEG})\\s*(?:=|bang)[^,.;]{1,20}?(?:,| va|, va|) $`).exec(T.slice(sent(i), i));
        if (carry && !sub) {
            const n = namesOf(carry[1]);
            sub = { refs: [{ type: 'line', a: n[0], b: n[1] }], start: i, adv: '' };
        }
        if (!sub && cutPts.length) sub = { refs: [{ type: 'plane', pts: cutPlane() }], start: i, adv: '' };
        if (!sub) continue;
        const allGen = (r: GRef): GRef[] => {
            // "các cạnh bên", "các mặt bên": tất cả
            if (r.type === 'lateral') return Array.from({ length: solid?.regular ? 1 : nb }, (_, k) => lateral(k)!).map((s) => ({ type: 'line', a: s[0], b: s[1] }));
            if (r.type === 'latFace') return Array.from({ length: solid?.regular ? 1 : nb }, (_, k) => latFace(k)!).map((pts) => ({ type: 'plane', pts }));
            return [r];
        };
        const list = sub.refs.flatMap(allGen);
        const eqs: Eq[] = [];
        const pairs: [GRef, GRef][] = nhau ? list.slice(1).map((x) => [list[0], x] as [GRef, GRef]) : list.map((x) => [x, b!.ref] as [GRef, GRef]);
        for (const [x, y] of pairs) {
            const X = geo(x),
                Y = geo(y);
            if (X && Y && v) eqs.push({ k: 'angle', a: X, b: Y, deg: v.deg });
        }
        if (v && eqs.length) add(sub.start, v.end, eqs, sub.start === i ? { text: `${sub.refs.map(say).join(', ')} ${orig(i, v.end)}` } : {});
        else if (!v && pairs.length === 1) {
            const p = concrete(pairs[0][0]),
                q = concrete(pairs[0][1]);
            if (p && q && !/bang nhau/.test(T.slice(oEnd, oEnd + 24))) ask(sub.start, oEnd + g[0].length, { kind: 'angle', a: p, b: q } as never);
        }
        // "tạo với đáy các góc bằng nhau"
        if (!v && /^\s*bang nhau/.test(T.slice(oEnd + g[0].length)) && solid?.apex && list.length > 2) {
            const G = b && geo(b.ref);
            if (G && baseNames(G)) {
                const isLine = kindOf(list[0]) === 'l';
                if (isLine) add(sub.start, oEnd + g[0].length + ' bang nhau'.length, base.slice(1).map((x) => ({ k: 'rel', s: [solid.apex!, x], u: [solid.apex!, base[0]], r: 1 })));
            }
        }
    }

    // ------------------------------------------------------------ 8. thể tích, diện tích, bán kính
    {
        type Of = { of: PRef | null; end: number };
        /** hai khối: "(hai) khối chóp S.AMN và S.ABC" */
        const pair = (i: number): [Of, Of] | null => {
            const j = eat(i, /^(?:cua |giua )?(?:(?:cac|hai) )?/);
            const a = solidAt(j);
            const s = a.end > j ? /^\s*(?:,|va(?![a-z])|voi(?![a-z])|so voi)\s*(?:the tich )?(?:cua )?/.exec(T.slice(a.end)) : null;
            if (!s) return null;
            const b = solidAt(a.end + s[0].length);
            return b.end > a.end + s[0].length ? [a, b] : null;
        };
        const names = (r: PRef | null) => (r ? namesOf((r as { name: string }).name) : null);
        const ratio = (at: number, end: number, a: PRef | null, b: PRef | null) => {
            if (JSON.stringify(a) === JSON.stringify(b)) return;
            const v = EQW.test(T.slice(end)) ? readValue(S, end + EQW.exec(T.slice(end))![0].length, '\u0000') : null;
            if (v) add(at, v.end, [{ k: 'volRatio', a: names(a), b: names(b), r: v.v }]);
            else ask(at, end, { kind: 'ratio', a, b } as never);
        };
        // "Gọi V1, V2 lần lượt là thể tích của khối chóp S.AMN và khối chóp S.ABC. Tính tỉ số V1/V2"
        const sym = new Map<string, PRef | null>();
        for (const m of each(`(V(?:'|\\d)?)(?:,| va|, va) (V(?:'|\\d)?) (?:(?:lan luot|tuong ung|theo thu tu) )*la (?:cac )?the tich `)) {
            const p = busy(m.index) ? null : pair(m.index + m[0].length);
            if (!p) continue;
            sym.set(m[1], p[0].of);
            sym.set(m[2], p[1].of);
            mark(m.index, p[1].end);
        }
        for (const m of each(`(?:goi |ky hieu |ki hieu |dat )?(V(?:'|\\d)?) la the tich `)) {
            const p = busy(m.index) || sym.has(m[1]) ? null : solidAt(m.index + m[0].length);
            if (!p || !/^\s*(?:[,.;]|va V)/.test(T.slice(p.end))) continue;
            sym.set(m[1], p.of);
            mark(m.index, p.end);
        }
        for (const m of each('(?:ti (?:so|le) )?(?:cua |giua )?(?:cac |hai )?(?:the tich )?V(\\d|\'|\\([A-Z\'\\d.]+\\))?\\s*[/:]\\s*V(\\d|\'|\\([A-Z\'\\d.]+\\))?(?![A-Za-z(])')) {
            if (busy(m.index)) continue;
            const of = (x: string | undefined): PRef | null | undefined => {
                if (!x || x[0] !== '(') return sym.get(`V${x ?? ''}`);
                const ns = namesOf(x);
                return solid && sameSet(ns, solid.labels) ? null : ns.length >= 4 ? { type: 'solid', name: x.slice(1, -1) } : undefined;
            };
            const [a, b] = [of(m[1]), of(m[2])];
            if (a !== undefined && b !== undefined) ratio(m.index, m.index + m[0].length, a, b);
        }
        for (const m of each('ti (?:so|le) (?:giua |cua )?(?:(?:hai|cac) )?the tich ')) {
            const p = busy(m.index) ? null : pair(m.index + m[0].length);
            if (p) ratio(m.index, p[1].end, p[0].of, p[1].of);
        }
    }
    for (const m of each('the tich(?![a-z])')) {
        const i = m.index;
        if (busy(i)) continue;
        let j = i + m[0].length;
        j = eat(j, /^V\d?(?![A-Za-z'(])/);
        j = eat(j, /^(?:cua )/);
        const ballQ = /^(?:khoi|hinh|mat) cau(?: \([A-Z]\))?(?: (?:do|nay|tren|da cho|noi tren))?/.exec(T.slice(skip(j)));
        if (ballQ && solid?.key !== 'sphere' && solid?.key !== 'hemisphere') {
            ball('volume', i, skip(j) + ballQ[0].length);
            continue;
        }
        const to = ballQ ? { of: null, end: skip(j) + ballQ[0].length } : solidAt(j);
        const v = valueAt(to.end, 3);
        if (v) add(i, v.end, [{ k: 'vol', pts: to.of ? namesOf((to.of as { name: string }).name) : null, v: v.v }]);
        else ask(i, to.end, { kind: 'volume', of: to.of } as never);
    }
    for (const m of each(`V\\s*\\(\\s*((?:${NM}){1,8}(?:\\.(?:${NM}){1,8})?)\\s*\\)`)) {
        if (busy(m.index)) continue;
        const ns = namesOf(m[1]);
        const of: PRef | null = solid && sameSet(ns, solid.labels) ? null : ns.length >= 4 ? { type: 'solid', name: m[1] } : null;
        const end = m.index + m[0].length;
        const v = valueAt(end, 3);
        if (v) add(m.index, v.end, [{ k: 'vol', pts: of ? ns : null, v: v.v }]);
        else ask(m.index, end, { kind: 'volume', of } as never);
    }
    for (const m of each('dien tich(?![a-z])')) {
        const i = m.index;
        if (busy(i)) continue;
        let j = i + m[0].length;
        const w = /^\s*(?:S )?(?:cua )?(xung quanh|toan phan)(?: S(?:xq|tp|\([a-z]+\))?)?/.exec(T.slice(j));
        if (w) {
            const to = solidAt(j + w[0].length);
            const which = w[1] === 'xung quanh' ? 'lateral' : 'total';
            const v = valueAt(to.end, 2);
            if (v) add(i, v.end, [{ k: 'surface', which, v: v.v }]);
            else ask(i, to.end, { kind: 'surface', which } as never);
            continue;
        }
        const c = /^\s*(?:S )?(?:cua )?(?:mat|hinh|khoi) cau(?: \([A-Z]\))?(?: (?:do|nay|tren|da cho|noi tren))?/.exec(T.slice(j));
        if (c) {
            const end = j + c[0].length;
            if (solid?.key === 'sphere') {
                const v = valueAt(end, 2);
                if (v) add(i, v.end, [{ k: 'surface', which: 'total', v: v.v }]);
                else ask(i, end, { kind: 'surface', which: 'total' } as never);
            } else ball('area', i, end);
            continue;
        }
        if (/^\s*(?:cua )?thiet dien/.test(T.slice(j))) continue;
        if (solid?.key === 'sphere' && !/^\s*(?:S )?(?:cua )?(?:duong tron|hinh tron|tam giac|tu giac)/.test(T.slice(j))) {
            const v = valueAt(j, 2);
            if (v) add(i, v.end, [{ k: 'surface', which: 'total', v: v.v }]);
            else ask(i, j, { kind: 'surface', which: 'total' } as never);
            continue;
        }
        const day = /^\s*(?:S )?(?:cua )?(?:mat )?day(?![a-z])(?: [BS](?:\([a-z]+\))?(?=\s*(?:=|bang|la(?![a-z])))|(?! [A-Z(]))/.exec(T.slice(j));
        if (day) {
            const v = valueAt(j + day[0].length, 2);
            if (v && isRound) add(i, v.end, [{ k: 'len', s: [cO, rim], v: Math.sqrt(v.v / Math.PI) }]);
            else if (v && nb) add(i, v.end, [{ k: 'area', pts: base, v: v.v }]);
            continue;
        }
        j = eat(j, /^(?:S )?(?:cua )?/);
        const p = polyList(j, 1);
        if (!p) continue;
        const v = valueAt(p.end, 2);
        if (v) add(i, v.end, [{ k: 'area', pts: p.polys[0], v: v.v }]);
        else ask(i, p.end, { kind: 'area', pts: p.polys[0] } as never);
    }
    for (const m of each(`S\\s*\\(\\s*((?:${NM}){3,8})\\s*\\)`)) {
        if (busy(m.index)) continue;
        const end = m.index + m[0].length;
        const v = valueAt(end, 2);
        if (v) add(m.index, v.end, [{ k: 'area', pts: namesOf(m[1]), v: v.v }]);
    }
    if (ballNamed)
        for (const m of each('ban kinh(?: R)?(?: (?:cua )?mat cau)?(?: \\([A-Z]\\))?')) if (!busy(m.index) && !valueAt(m.index + m[0].length, 1)) ball('radius', m.index, m.index + m[0].length);

    // ------------------------------------------------------------ 9. khối tròn xoay: thiết diện qua trục, góc ở đỉnh
    if (solid && isRound) {
        const ax = [...T.matchAll(/(?:thiet dien[^.;]{0,30}?|mat phang[^.;]{0,20}?)(khong (?:di )?)?qua truc/g)].find((m) => !m[1]);
        if (ax && !busy(ax.index)) {
            const from = ax.index + ax[0].length;
            const m = new RegExp(`(?:la|duoc|thu duoc)[^.;]{0,40}?(tam giac deu|tam giac vuong can|tam giac vuong|hinh vuong|hinh chu nhat)(?![a-z])`).exec(T.slice(from, from + 120));
            if (m) {
                const end = from + m.index + m[0].length + new RegExp(`^(?: \\(?(?:${NM}){3,4}${END}\\)?)?`).exec(T.slice(from + m.index + m[0].length))![0].length;
                const h = /^\s*(?:,\s*)?(?:co )?(?:do dai )?canh (huyen|goc vuong)\s*/.exec(T.slice(end));
                const c = h ? null : /^\s*(?:,\s*)?(?:co )?(?:do dai )?canh(?! (?:huyen|goc))\s*/.exec(T.slice(end));
                const s = /^\s*(?:,\s*)?(?:co |va co )?dien tich\s*/.exec(T.slice(end));
                const q = h ?? c ?? s;
                const v = q ? valueAt(end + q[0].length, s && !h && !c ? 2 : 1, false) : null;
                const eqs: Eq[] = [];
                const kind = m[1];
                if (solid.key === 'cone') {
                    if (kind === 'tam giac deu') eqs.push({ k: 'angle3', p: [rim, cS, cO], deg: 30 });
                    else if (/vuong/.test(kind)) eqs.push({ k: 'angle3', p: [rim, cS, cO], deg: 45 });
                    if (v && h?.[1] === 'huyen') eqs.push({ k: 'len', s: [cO, rim], v: v.v / 2 });
                    else if (v && (h || c)) eqs.push({ k: 'len', s: [cS, rim], v: v.v });
                    else if (v && s) eqs.push({ k: 'param', key: 'r', v: kind === 'tam giac deu' ? Math.sqrt(v.v / Math.sqrt(3)) : Math.sqrt(v.v) });
                } else if (solid.key === 'cylinder' && kind === 'hinh vuong') {
                    eqs.push({ k: 'rel', s: [cO, cS], u: [cO, rim], r: 2 });
                    if (v) eqs.push({ k: 'len', s: [cO, cS], v: s && !c ? Math.sqrt(v.v) : v.v });
                }
                const cut = T.slice(sent(ax.index), ax.index).search(/(?:^|[^a-z])cat(?![a-z])/);
                if (eqs.length) add(ax.index, v?.end ?? end, eqs, cut >= 0 ? { text: orig(sent(ax.index) + cut, v?.end ?? end) } : {});
            }
        }
        if (solid.key === 'cone')
            for (const m of each('(?:goc (?:giua|tao boi) )?(?:(?:cac|mot|moi) )?duong sinh(?: l)? (?:(?:cua (?:hinh|khoi|mat) non )?(?:va|voi)|(?:tao|hop)(?: thanh)? voi) (?:(?:mat phang|mat) )?(?:day|truc)(?: (?:cua )?(?:hinh|khoi|mat) non)?(?:,? (?:mot|cac) goc)?')) {
                const v = busy(m.index) ? null : angleAt(m.index + m[0].length);
                const p: [string, string, string] = /truc/.test(m[0]) ? [rim, cS, cO] : [cS, rim, cO];
                if (v) add(m.index, v.end, [{ k: 'angle3', p, deg: v.deg }]);
                else if (/^goc/.test(m[0]) && !busy(m.index)) ask(m.index, m.index + m[0].length, { kind: 'angle3', pts: p } as never);
            }
        if (solid.key === 'cone')
            for (const m of each('(?:so do )?(?:cua )?goc o dinh(?: (?:cua )?(?:hinh|khoi|mat) non(?: \\([A-Z]\\))?(?: (?:da cho|nay|do|tren))?)?')) {
                if (busy(m.index)) continue;
                const end = m.index + m[0].length;
                const v = angleAt(end);
                if (v) add(m.index, v.end, [{ k: 'angle3', p: [rim, cS, cO], deg: v.deg / 2 }]);
                else {
                    // đường kính qua điểm mẫu: thiết diện qua trục
                    const b = solid.rim?.axial ? solid.rim.pts[1] : fresh(['B', 'C', 'D', 'M']);
                    if (!cons.some((c) => c.c.name === b)) cons.push({ c: { kind: 'reflect', name: b, p: rim, across: { type: 'point', name: cO } }, at: m.index, end, text: '' });
                    ask(m.index, end, { kind: 'angle3', pts: [rim, cS, b] } as never);
                }
            }
    }

    // ------------------------------------------------------------ 10. vuông góc, song song
    /** các đa giác đã nhắc tới trước vị trí i trong câu */
    const polysBefore = (i: number): string[][] => {
        const s = sent(i);
        return [...T.slice(s, i).matchAll(new RegExp(`(?:${NM}){3,8}`, 'g'))].filter((m) => !/[A-Za-z'\d.]/.test(T[s + m.index - 1] ?? ' ') && T[s + m.index + m[0].length] !== '.').map((m) => namesOf(m[0]));
    };
    const relate = (rel: 'perp' | 'par', subs: GRef[], objs: GRef[]): Eq[] => {
        const out: Eq[] = [];
        for (const x of subs)
            for (const y of objs) {
                const a = geo(x),
                    b = geo(y);
                if (a && b && !('p' in a) && !('p' in b)) out.push({ k: rel, a, b });
            }
        return out;
    };
    for (const m of each('vuong goc|⊥|song song|∥')) {
        const i = m.index;
        if (busy(i)) continue;
        const rel = /vuong|⊥/.test(m[0]) ? 'perp' : 'par';
        const s = sent(i);
        const pre = T.slice(s, i);
        if (/(?:duong|canh goc) $/.test(pre) || /goc $/.test(pre)) continue;
        let j = i + m[0].length;
        const v = /^\s*(?:voi|cung voi)(?![a-z])\s*/.exec(T.slice(j));
        if (v) j += v[0].length;
        const nhau = /^\s*nhau(?![a-z])/.exec(T.slice(j));
        const inPlane = /(?:nam (?:trong|tren)|thuoc|o trong) (?:(?:hai|cac|mot) )?(?:mat phang|mat) $/.exec(pre);
        const pairwise = /doi mot $/.test(pre);
        let subs: GRef[] = [];
        let start = i;
        if (inPlane) {
            const ps = polysBefore(i - inPlane[0].length).filter((p) => !nb || !sameSet(p, base) || nhau);
            subs = (nhau ? ps.slice(-2) : ps.slice(-1)).map((pts) => ({ type: 'plane', pts }));
            start = i - inPlane[0].length;
        } else {
            const b = before(i);
            if (b) {
                subs = b.refs;
                start = b.start;
                if (pairwise || nhau) {
                    // "OA, OB, OC đôi một vuông góc", "(SAB) và (ABC) vuông góc với nhau": lấy cả danh sách
                    const all = LISTB.exec(pre);
                    if (all) {
                        const from = s + all.index + all[0].indexOf(all[1]);
                        const l = listAll(from, from + all[1].length);
                        if (l.length > subs.length) {
                            subs = l.map((o) => o.ref);
                            start = l[0].start;
                        }
                    }
                }
            } else {
                // "SA = 2a và vuông góc với đáy", "Tam giác SAB đều và vuông góc với đáy"
                const c = new RegExp(`(?:^|[^A-Za-z'\\d])(${SEG})\\s*(?:=|bang)[^,.;]{1,20}?(?:,| va|, va|) $`).exec(pre);
                if (c) {
                    const n = namesOf(c[1]);
                    subs = [{ type: 'line', a: n[0], b: n[1] }];
                } else if (/(?:deu|can|vuong|tai [A-Z]'?\d?|cung|va) $/.test(pre)) {
                    const ps = polysBefore(i).filter((p) => !nb || !sameSet(p, base));
                    if (ps.length) subs = [{ type: 'plane', pts: ps[ps.length - 1] }];
                }
            }
        }
        if (!subs.length) continue;
        // "các cạnh bên đôi một vuông góc"
        if ((pairwise || nhau) && subs.length === 1 && nb) {
            if (subs[0].type === 'lateral') subs = base.map((_, k) => lateral(k)!).map(([a, b]) => ({ type: 'line', a, b }));
            else if (subs[0].type === 'latFace') subs = base.map((_, k) => ({ type: 'plane', pts: latFace(k)! }));
        }
        /** "SA = 2a và vuông góc với đáy" → "SA vuông góc với đáy" */
        const who = start === i || inPlane ? `${subs.map(say).join(', ')} ` : '';
        if (pairwise || nhau) {
            const end = nhau ? j + nhau[0].length : i + m[0].length;
            const eqs: Eq[] = [];
            for (let x = 0; x < subs.length; x++) for (let y = x + 1; y < subs.length; y++) eqs.push(...relate(rel, [subs[x]], [subs[y]]));
            if (eqs.length) add(start, end, eqs, who ? { text: who + orig(start, end) } : {});
            continue;
        }
        const o = listAt(j, 4);
        if (!o) continue;
        let end = o.end;
        // "đáy (ABCD)", "đáy tại A"
        const tail = new RegExp(`^\\s*\\((?:${NM}){3,8}\\)`).exec(T.slice(end));
        if (tail && o.refs[0].type === 'base') end += tail[0].length;
        const eqs = relate(rel, subs, o.refs);
        if (!eqs.length) continue;
        const tai = new RegExp(`^\\s*(?:tai|o) (?:diem )?(${NM})${END}`).exec(T.slice(end));
        if (tai) end += tai[0].length;
        add(start, end, eqs, { ...(who ? { text: who + orig(start, end) } : {}), ...(tai && !vertexSet.has(tai[1]) ? { note: `chân đường vuông góc là ${tai[1]}` } : {}) });
    }
    // "Trên đường thẳng vuông góc với (ABCD) tại A lấy điểm S", "Qua A kẻ đường thẳng d vuông góc với (ABCD), trên d lấy điểm S"
    if (solid?.apex && nb) {
        const flat = `(?:voi )?(?:mat phang )?(?:chua )?(?:(?:mat )?day|(?:tam giac |hinh vuong |hinh chu nhat |hinh thoi )?\\(?(?:${NM}){3,8}\\)?)(?: \\((?:${NM}){3,8}\\))?`;
        const ln = '(?:duong thang|nua duong thang|tia)(?: [a-z]{1,2})?';
        const get = `(?:[.,;] ?|\\s)[^;]{0,30}?(?:lay|co|cho)(?: (?:mot|cac))? diem (${NM})${END}`;
        for (const src of [`(?:tren )?${ln} vuong goc ${flat} (?:tai|o) (?:diem |dinh )?(${NM})${END}`, `(?:tren )?${ln},? (?:di )?qua (?:diem |dinh )?(${NM})${END},?(?: va)? vuong goc ${flat}`, `(?:qua|tu|tai) (?:diem |dinh )?(${NM})${END},? (?:ta )?(?:ke|dung|ve) ${ln} vuong goc ${flat}`])
            for (const m of each(src + get)) {
                const [foot, top] = [m[1], m[2]];
                if (busy(m.index) || top !== solid.apex || foot === top) continue;
                add(m.index, m.index + m[0].length, [{ k: 'perp', a: { l: [top, foot] }, b: { pl: base } }]);
            }
        for (const m of each(`(?:tren )?tia ([a-z])[xyzt] vuong goc ${flat}${get}`)) if (!busy(m.index) && m[2] === solid.apex) add(m.index, m.index + m[0].length, [{ k: 'perp', a: { l: [m[2], m[1].toUpperCase()] }, b: { pl: base } }]);
    }
    function listAll(from: number, stop: number): Obj[] {
        const out: Obj[] = [];
        let j = from;
        while (j < stop) {
            const o = objAt(j);
            if (!o || o.end > stop) break;
            out.push(o);
            const k = eat(o.end, /^(?:, va |,|;|va )\s*/);
            if (k === o.end) break;
            j = k;
        }
        const last = out[out.length - 1];
        return last ? out.filter((o) => kindOf(o.ref) === kindOf(last.ref)) : [];
    }

    // ------------------------------------------------------------ 11. hình dạng của mặt đáy, mặt bên, tam giác
    const FACE_SUBJ = new RegExp(`(?:^|[^A-Za-z'\\d.])(${FW}(?:\\((?:${NM}){3,8}\\)|(?:${NM}){3,8})(?:${SEP}${FW}(?:\\((?:${NM}){3,8}\\)|(?:${NM}){3,8}))*)\\s*(?:(?:deu|cung|lan luot) )*la\\s*(?:(?:mot|hai|ba|cac|nhung) )?$`);
    const BASE_SUBJ = new RegExp(`(?:^|[^a-z])day(?: \\(?((?:${NM}){3,8})\\)?)?(?: cua (?:(?:hinh|khoi) )?(?:chop|lang tru|hop|no)(?: (?:nay|do))?(?: ${OBJ}(?:\\.(?:${NM})+)?)?)?\\s*(?:la|:)?\\s*(?:(?:mot|cac) )?$`);
    for (const m of each(SHAPE_SRC)) {
        const i = m.index;
        if (busy(i)) continue;
        const goal = inProof(i) || inClaim(i);
        const pre = T.slice(sent(i), i);
        if (/(?:tam|trong tam|truc tam|giao diem|dien tich|cheo)(?: [A-Z]'?\d?)?(?: cua)?(?: (?:cac|hai|mot))? $/.test(pre) && /^tam giac/.test(m[0])) continue;
        const word = SHAPE.exec(T.slice(i))![1];
        let j = i + m[0].length;
        let name: string[] | null = null;
        const at: string[] = [];
        let equi = /deu$/.test(word),
            right = false,
            iso = false;
        let center = '';
        let parallel: [string, string] | undefined, diameter: [string, string] | undefined;
        let side: Val | null = null,
            hyp: Val | null = null,
            leg: Val | null = null,
            diag: Val | null = null,
            hypSeg: string[] | null = null;
        const tri = word === 'tam giac';
        let shown = 0;
        for (;;) {
            const k = skip(j);
            const r = T.slice(k);
            let q: RegExpExecArray | null;
            if ((q = /^(deu|vuong can|vuong(?! goc)|can|thuong|nhon|tu|bat ky|bat ki|loi)(?![a-z])/.exec(r))) {
                if (q[1] === 'deu') {
                    // "tam giác đều" chứ không phải "… đều bằng", "… đều nằm"
                    if (/^deu (?:bang|co|la|nam|vuong|cung|tao|hop)(?![a-z])/.test(r) && name) break;
                    equi = true;
                }
                if (/vuong/.test(q[1])) right = true;
                if (/can/.test(q[1])) iso = true;
                j = k + q[0].length;
            } else if (!name && (q = new RegExp(`^\\(?((?:${NM}){3,8})${END}\\)?`).exec(r))) {
                name = namesOf(q[1]);
                j = k + q[0].length;
            } else if ((q = new RegExp(`^(?:tai|o|dinh|tai dinh) (?:cac dinh )?(${NM})${END}(?:(?:, | va )(${NM})${END})?`).exec(r)) && !at.length && (right || iso)) {
                at.push(q[1]);
                if (q[2] && !tri) at.push(q[2]);
                j = k + (q[2] && tri ? q[0].indexOf(q[1]) + q[1].length : q[0].length);
            } else if ((q = new RegExp(`^,? ?(?:co )?tam (?:la )?(${NM})${END}`).exec(r))) {
                center = q[1];
                j = k + q[0].length;
            } else if ((q = /^(?:, ?| va |va )?(?:co |voi )?(?:do dai )?(?:(?:cac|ba|bon|moi|hai) )?canh(?! (?:ben|day|huyen|goc|cua))(?![a-z])\s*(?:(?:deu|cung) )*/.exec(r))) {
                const v = valueAt(k + q[0].length, 1, false);
                if (!v || side) break;
                side = v;
                j = v.end;
            } else if ((q = /^(?:, ?| va |va )?(?:co |voi )?(?:do dai )?(?:(?:cac|hai) )?canh (huyen|goc vuong)\s*/.exec(r))) {
                const s = new RegExp(`^${SEG}${END}`).exec(T.slice(k + q[0].length));
                if (s) {
                    if (q[1] === 'huyen') {
                        hypSeg = namesOf(s[0]);
                        shown = k + q[0].length + s[0].length;
                    }
                    break;
                }
                const v = valueAt(k + q[0].length, 1, false);
                if (!v) break;
                if (q[1] === 'huyen') hyp = v;
                else leg = v;
                j = v.end;
            } else if ((q = /^(?:, ?| va |va )?(?:co |voi )?(?:do dai )?duong cheo\s*/.exec(r))) {
                const v = valueAt(k + q[0].length, 1, false);
                if (!v) break;
                diag = v;
                j = v.end;
            } else if ((q = new RegExp(`^,? ?(?:noi tiep )?(?:trong )?(?:(?:nua )?duong tron )?(?:tam (?:${NM}) )?(?:co )?duong kinh (${SEG})${END}`).exec(r))) {
                const n = namesOf(q[1]);
                diameter = [n[0], n[1]];
                shown = k + q[0].length;
                j = shown - (/^\s*(?:=|bang)/.test(T.slice(shown)) ? q[1].length : 0);
                if (j < shown) break;
            } else if ((q = new RegExp(`^,? ?(?:co |voi )?(?:(?:hai )?(?:canh )?day(?: lon)?(?: la)? )(${SEG})${END}(?:(?:, | va )(${SEG})${END})?`).exec(r)) && !tri) {
                const n = namesOf(q[1]);
                parallel = [n[0], n[1]];
                // phần số đo để lại cho phần đọc độ dài
                if (/^\s*(?:=|bang)/.test(T.slice(k + q[0].length))) {
                    j = k + q[0].lastIndexOf(q[2] ?? q[1]);
                    shown = k + q[0].length;
                    break;
                }
                j = k + q[0].length;
            } else if ((q = new RegExp(`^,? ?\\(?(?:co |voi )?(${SEG}) (?:∥|song song (?:voi )?) ?(${SEG})${END}\\)?`).exec(r)) && !tri) {
                const n = namesOf(q[1]);
                parallel = [n[0], n[1]];
                j = k + q[0].length;
            } else break;
        }
        // chủ ngữ
        let subjects: (string[] | null)[] = [];
        let start = i;
        if (name) subjects = [name];
        else {
            const f = FACE_SUBJ.exec(pre);
            const b = f ? null : BASE_SUBJ.exec(pre);
            const allFaces = /(?:cac |moi |tat ca (?:cac )?|bon |ba )mat ben(?: (?:cua )?(?:(?:hinh|khoi) )?(?:chop|lang tru|hop|no)(?: (?:da cho|nay|do))?(?: [A-Z](?:[A-Z'\d.])*)?)? (?:(?:deu|cung) )*la\s*(?:(?:cac|nhung|mot|bon|ba) )?$/.exec(pre);
            if (allFaces && nb) {
                subjects = Array.from({ length: nb }, (_, k) => latFace(k)!);
                start = i - allFaces[0].length;
            } else if (f) {
                start = sent(i) + f.index + f[0].indexOf(f[1]);
                subjects = [...f[1].matchAll(new RegExp(`(?:${NM}){3,8}`, 'g'))].map((x) => namesOf(x[0]));
                if (!/(?:hai|cac|ba) $/.test(f[0]) && subjects.length > 1 && !/^(?:cac|hai|ba)/.test(f[1])) subjects = subjects.slice(-1);
            } else if (b) {
                start = sent(i) + b.index + b[0].indexOf('day');
                subjects = [b[1] ? namesOf(b[1]) : base.length ? base : null];
            }
        }
        subjects = subjects.filter((x) => x);
        if (!subjects.length) continue;
        const kind: ShapeKind | null = tri
            ? equi
                ? 'equi'
                : right && iso
                  ? 'rightIso'
                  : right
                    ? 'right'
                    : iso
                      ? 'iso'
                      : null
            : word === 'hinh vuong'
              ? 'square'
              : word === 'hinh chu nhat'
                ? 'rect'
                : word === 'hinh thoi'
                  ? 'rhombus'
                  : word === 'hinh binh hanh'
                    ? 'para'
                    : word === 'hinh thang'
                      ? right
                          ? 'trapRight'
                          : iso
                            ? 'trapIso'
                            : 'trap'
                      : word === 'nua luc giac deu'
                        ? 'halfHex'
                        : word === 'luc giac deu'
                          ? 'hex'
                          : 'pent';
        if (!kind && !side) continue;
        // câu hỏi "tam giác SBC là tam giác gì", "là hình gì"
        let eqs: Eq[] = [];
        let alts: Eq[][] | undefined;
        /** "các mặt bên là tam giác vuông": mỗi mặt một dữ kiện, vì góc vuông của từng mặt có thể ở đỉnh khác nhau */
        const apart = subjects.length > 1 && (goal || (tri && (right || iso) && !at.length && !hypSeg));
        for (const P of subjects as string[][]) {
            const isBase = nb > 0 && (sameSet(P, base) || (!!solid?.top.length && sameSet(P, solid.top)));
            const at0 = isBase && solid?.top.length && sameSet(P, solid.top) ? at.map((n) => base[solid.top.indexOf(n)] ?? n) : at;
            const e = (a: number, b: number): [string, string] => [P[a % P.length], P[b % P.length]];
            if (hypSeg && tri && !at.length) at0.push(...P.filter((n) => !hypSeg!.includes(n)).slice(0, 1));
            if (isBase && kind && !goal) baseShapes.push({ kind, at: at0, ...(parallel ? { parallel } : {}), ...(diameter ? { diameter } : {}), pos: i });
            if (center && !vertexSet.has(center) && !cons.some((c) => c.c.name === center)) cons.push({ c: { kind: 'center', name: center, of: P.join('') }, at: i, end: j, text: '' });
            if (tri) {
                const v = at0[0] ? P.indexOf(at0[0]) : -1;
                const legs = (k: number): [[string, string], [string, string]] => [
                    [P[k], P[(k + 1) % 3]],
                    [P[k], P[(k + 2) % 3]]
                ];
                const make = (k: number): Eq[] => {
                    const [a, b] = legs(k);
                    const o: Eq[] = [];
                    if (right) o.push({ k: 'angle3', p: [a[1], P[k], b[1]], deg: 90 });
                    if (iso) o.push({ k: 'rel', s: a, u: b, r: 1 });
                    if (leg) o.push({ k: 'len', s: a, v: leg.v });
                    if (hyp) o.push({ k: 'len', s: [a[1], b[1]], v: hyp.v });
                    return o;
                };
                if (equi) {
                    if (goal || !isBase || solid?.key !== 'pyramid') eqs.push({ k: 'rel', s: e(0, 1), u: e(1, 2), r: 1 }, { k: 'rel', s: e(1, 2), u: e(2, 0), r: 1 });
                    if (side) eqs.push({ k: 'len', s: e(0, 1), v: side.v });
                } else if (right || iso) {
                    if (v >= 0) eqs.push(...make(v));
                    else {
                        // không nói vuông (cân) tại đâu: thử đỉnh ở giữa tên trước, rồi các đỉnh còn lại
                        const order = [1, 0, 2];
                        alts = order.map((k) => make(k));
                        if (isBase && !goal) baseShapes[baseShapes.length - 1].at = [];
                    }
                    if (side) eqs.push({ k: 'len', s: v >= 0 ? legs(v)[0] : e(0, 1), v: side.v });
                } else if (side) eqs.push({ k: 'len', s: e(0, 1), v: side.v }, { k: 'len', s: e(1, 2), v: side.v }, { k: 'len', s: e(2, 0), v: side.v });
            } else {
                if (goal && kind && /^(?:square|rect|rhombus|para)$/.test(kind)) eqs.push({ k: 'par', a: { l: e(0, 1) }, b: { l: e(3, 2) } }, { k: 'par', a: { l: e(0, 3) }, b: { l: e(1, 2) } });
                if (goal && kind && /^trap/.test(kind)) alts = [[{ k: 'par', a: { l: e(0, 1) }, b: { l: e(3, 2) } }], [{ k: 'par', a: { l: e(0, 3) }, b: { l: e(1, 2) } }]];
                if (goal || !isBase || solid?.key === 'cuboid') {
                    if (kind === 'square' || kind === 'rhombus') eqs.push({ k: 'rel', s: e(0, 1), u: e(1, 2), r: 1 });
                    if (kind === 'square' || kind === 'rect') eqs.push({ k: 'angle3', p: [P[0], P[1], P[2]], deg: 90 });
                }
                if (side) eqs.push({ k: 'len', s: e(0, 1), v: side.v });
                if (diag) eqs.push({ k: 'len', s: e(0, 2), v: diag.v });
            }
            if (apart) {
                add(start, j, eqs, { ...(alts ? { alts } : {}), text: `${P.join('')} là ${orig(i, i + SHAPE.exec(T.slice(i))![0].length)}${S.slice(i + SHAPE.exec(T.slice(i))![0].length, j).trimEnd().replace(/^(?=\S)/, ' ')}` });
                eqs = [];
                alts = undefined;
            }
        }
        if (!apart) add(start, j, eqs, { ...(alts ? { alts } : {}), ...(shown > j ? { text: orig(start, shown) } : {}) });
    }

    // ------------------------------------------------------------ 12. độ dài gọi bằng chữ
    type Word = 'edge' | 'all' | 'baseEdge' | 'topEdge' | 'lateral' | 'height' | 'radius' | 'diameter' | 'gen' | 'perimeter';
    const WORD = /^(?:do dai )?(?:(tat ca (?:cac )?canh|moi canh|cac canh(?= (?:deu|cung|bang)))|((?:(?:tat ca|cac|moi) )*canh (?:cua )?day)|((?:(?:tat ca|cac|moi) )*canh ben)|(chieu cao|duong cao)|(ban kinh(?: duong tron)?(?: day)?)|(duong kinh(?: duong tron)?(?: day)?)|((?:cac )?duong sinh)|(chu vi (?:duong tron )?day)|(canh))(?![a-z])/;
    const wordOf = (m: RegExpExecArray): Word => (m[1] ? 'all' : m[2] ? 'baseEdge' : m[3] ? 'lateral' : m[4] ? 'height' : m[5] ? 'radius' : m[6] ? 'diameter' : m[7] ? 'gen' : m[8] ? 'perimeter' : 'edge');
    const OF = new RegExp(`^ (?:cua )?(?:(?:hinh|khoi|mat) )(?:chop|lang tru|tru|non|hop chu nhat|hop|lap phuong|tu dien|cau)(?: (?:deu|tu giac|tam giac|luc giac|dung|da cho|nay|do))*(?: (?:${NM}){1,8}(?:\\.(?:${NM}){1,8})?${END})?(?: (?:da cho|nay|do))?`);
    const plural = (w: string) => /(?:tat ca|cac|moi)/.test(w);
    const segsOf = (w: Word, many: boolean): [string, string][] => {
        if (!solid) return [];
        const all = (f: (i: number) => [string, string] | null) => Array.from({ length: nb }, (_, i) => f(i)).filter((x): x is [string, string] => !!x);
        const oneOrAll = (f: (i: number) => [string, string] | null) => {
            const l = all(f);
            return many || !solid.regular ? l : l.slice(0, 1);
        };
        switch (w) {
            case 'baseEdge':
                return many ? all(baseEdge) : all(baseEdge).slice(0, 1);
            case 'topEdge':
                return solid.top.length ? [[solid.top[0], solid.top[1]]] : [];
            case 'lateral':
                return solid.apex ? oneOrAll(lateral) : all(lateral).slice(0, 1);
            case 'all':
            case 'edge':
                if (solid.key === 'octahedron') return [['A', 'B']];
                if (solid.key === 'cube' || solid.key === 'tetra-regular') return [[solid.labels[0], solid.labels[1]]];
                if (solid.key === 'tetra') {
                    const L = solid.labels;
                    return w === 'all' ? [[L[0], L[1]], [L[0], L[2]], [L[0], L[3]], [L[1], L[2]], [L[1], L[3]], [L[2], L[3]]] : [];
                }
                return w === 'all' ? [...oneOrAll(baseEdge), ...oneOrAll(lateral)] : all(baseEdge).slice(0, 1);
            case 'height':
                return ['cone', 'cylinder', 'cone-frustum'].includes(solid.key) ? [[cO, cS]] : [];
            case 'radius':
            case 'diameter':
            case 'perimeter':
                return isRound ? [[cO, rim]] : [];
            case 'gen':
                return solid.key === 'cone' ? [[cS, rim]] : solid.key === 'cylinder' || solid.key === 'cone-frustum' ? [[rim, rimTop]] : [];
        }
    };
    const setWord = (w: Word, many: boolean, v: number): Eq[] => {
        if (w === 'height' && !isRound) return solid ? [{ k: 'param', key: 'h', v }] : [];
        const f = w === 'diameter' ? v / 2 : w === 'perimeter' ? v / (2 * Math.PI) : v;
        return segsOf(w, many).map((s) => ({ k: 'len', s, v: f }));
    };
    for (const m0 of each('(?:do dai |tat ca |cac |moi )*(?:canh|chieu cao|duong cao|ban kinh|duong kinh|duong sinh|chu vi)(?![a-z])')) {
        const i = m0.index;
        if (busy(i)) continue;
        const m = WORD.exec(T.slice(i));
        if (!m || !solid) continue;
        const w = wordOf(m);
        const many = plural(m[0]);
        let j = i + m[0].length;
        // chóp cụt: "cạnh đáy lớn bằng 4a, cạnh đáy nhỏ bằng 2a"
        if (solid.key === 'frustum' && w === 'baseEdge') {
            const k = /^ (lon|nho|be)(?![a-z])/.exec(T.slice(j));
            const end = j + (k?.[0].length ?? 0);
            const v = valueAt(end, 1, false);
            const w2 = v && /^\s*(?:va|,)\s*/.exec(T.slice(v.end));
            const v2 = !k && v && w2 ? readValue(S, v.end + w2[0].length, 'a') : null;
            const [bot, top] = [baseEdge(0)!, [solid.top[0], solid.top[1]] as [string, string]];
            if (v && v2) {
                add(i, v2.end, [{ k: 'len', s: bot, v: Math.max(v.v, v2.v) }, { k: 'len', s: top, v: Math.min(v.v, v2.v) }]);
                continue;
            }
            if (v && k) {
                add(i, v.end, [{ k: 'len', s: k[1] === 'lon' ? bot : top, v: v.v }]);
                continue;
            }
        }
        if (isRound && w === 'radius' && solid.key === 'cone-frustum') {
            const k = /^ (lon|nho|be)/.exec(T.slice(j));
            const v = k && valueAt(j + k[0].length, 1, false);
            if (k && v) add(i, v.end, [{ k: 'param', key: k[1] === 'lon' ? 'R' : 'r', v: v.v }]);
            continue;
        }
        const of = OF.exec(T.slice(j));
        if (of) j += of[0].length;
        // hai đại lượng: "cạnh đáy và cạnh bên cùng bằng a"
        const w2m = /^(?: va |, )(?=canh ben|canh day|chieu cao|duong sinh|ban kinh)/.exec(T.slice(j));
        const m2 = w2m && WORD.exec(T.slice(j + w2m[0].length));
        if (w2m && m2) {
            const k = j + w2m[0].length + m2[0].length;
            const v = valueAt(k, 1);
            if (v) {
                add(i, v.end, [...setWord(w, many, v.v), ...setWord(wordOf(m2), plural(m2[0]), v.v)]);
                continue;
            }
        }
        const sym = /^ ([hlrR])(?![a-z'])/.exec(T.slice(j));
        if (sym) j += sym[0].length;
        const seg = new RegExp(`^ (${SEG})${END}`).exec(T.slice(j));
        if (seg) {
            // có tên: phần số đo do mục độ dài đọc; đường cao thì vuông góc với đáy
            const n = namesOf(seg[1]);
            if (w === 'height' && solid.apex && n.includes(solid.apex) && nb) add(i, j + seg[0].length, [{ k: 'perp', a: { l: [solid.apex, n.find((x) => x !== solid.apex)!] }, b: { pl: base } }]);
            if (w === 'height') seen.fill(0, j, j + seg[0].length);
            continue;
        }
        if (w === 'edge' && !['cube', 'tetra-regular', 'octahedron'].includes(solid.key) && !(solid.regular || baseShapes.some((s) => ['equi', 'square', 'rhombus'].includes(s.kind)))) continue;
        const eqNhau = /^\s*(?:(?:deu|cung) )?bang nhau/.exec(T.slice(j));
        if (eqNhau) {
            const l = segsOf(w, true);
            if (l.length > 1) add(i, j + eqNhau[0].length, l.slice(1).map((s) => ({ k: 'rel', s, u: l[0], r: 1 })));
            continue;
        }
        const v = valueAt(j, 1, false);
        if (v) {
            add(i, v.end, setWord(w, many, v.v));
            continue;
        }
        // "cạnh bên gấp hai lần cạnh đáy", "chiều cao bằng cạnh đáy"
        const g = /^\s*(?:(?:gap|dai gap|bang)(?![a-z])\s*)+(?:(doi|hai|ba|bon)(?: lan)? |(mot nua|nua) |)/.exec(T.slice(j));
        if (g) {
            let k = g[1] ? ({ doi: 2, hai: 2, ba: 3, bon: 4 }[g[1]] ?? 1) : g[2] ? 0.5 : 1;
            let p = j + g[0].length;
            const c = !g[1] && !g[2] ? readValue(S, p, '\u0000') : null;
            if (c) {
                k = c.v;
                p = eat(c.end, /^lan(?![a-z])\s*/);
            }
            const m3 = WORD.exec(T.slice(skip(p)));
            const s3 = segList(p, 1);
            const target = s3 ? s3.segs[0] : m3 ? segsOf(wordOf(m3), false)[0] : null;
            const end = s3 ? s3.end : m3 ? skip(p) + m3[0].length : p;
            const half = m3 && wordOf(m3) === 'diameter' ? 2 : 1;
            if (target) {
                // "… và bằng 2a": giá trị chung
                const more = /^\s*(?:va|,|,? va)\s*(?:(?:cung|deu) )?(?=bang|=)/.exec(T.slice(end));
                const v2 = more && valueAt(end + more[0].length, 1);
                const rel: Eq[] = w === 'height' && !isRound ? [{ k: 'height', u: target, r: k * half }] : segsOf(w, many).map((s) => ({ k: 'rel', s, u: target, r: k * half * (w === 'diameter' ? 0.5 : 1) }));
                add(i, v2 ? v2.end : end, v2 ? [...rel, ...setWord(w, many, v2.v)] : rel);
                continue;
            }
        }
        const pre = T.slice(sent(i), i);
        if (/(?:tinh|tim|xac dinh)(?: theo a)?(?: (?:do dai|gia tri))?(?: cua)?\s*$/.test(pre) || /^\s*(?:bang|la)?\s*[?.:]?\s*$/.test(T.slice(j))) {
            const s = segsOf(w, false)[0];
            if (w === 'height' && !isRound) ask(i, j, { kind: 'height' } as never);
            else if (s && w !== 'perimeter' && w !== 'diameter') ask(i, j, { kind: 'length', a: s[0], b: s[1] } as never);
        }
    }
    // "chiều dài 3 m, chiều rộng 2 m"
    if (solid && (solid.key === 'cuboid' || (nb === 4 && baseShapes.some((s) => s.kind === 'rect'))))
        for (const m of each('chieu (dai|rong)(?![a-z])')) {
            const v = busy(m.index) ? null : valueAt(m.index + m[0].length, 1, false);
            if (v) add(m.index, v.end, [{ k: 'len', s: m[1] === 'dai' ? [base[0], base[1]] : [base[0], base[3]], v: v.v }]);
        }
    // chóp cụt: "đáy lớn có cạnh 4a", "đáy nhỏ là hình vuông cạnh 2a"
    if (solid?.key === 'frustum')
        for (const m of each('day (lon|nho|be)(?: (?:la|co|hinh vuong|tam giac deu|luc giac deu|co do dai))*(?: canh)?(?![a-z])')) {
            const v = busy(m.index) ? null : valueAt(m.index + m[0].length, 1, false);
            if (v) add(m.index, v.end, [{ k: 'len', s: m[1] === 'lon' ? baseEdge(0)! : [solid.top[0], solid.top[1]], v: v.v }]);
        }
    // "kim tự tháp cao 147 m"
    if (solid && !isRound)
        for (const m of each('cao (?=\\d)')) {
            const v = busy(m.index) || /(?:chieu|duong) $/.test(T.slice(0, m.index)) ? null : valueAt(m.index + m[0].length, 1, false);
            if (v) add(m.index, v.end, [{ k: 'param', key: 'h', v: v.v }]);
        }
    // đường chéo của hình hộp, của đáy
    if (solid && nb === 4)
        for (const m of each('(?:do dai )?(?:cac |mot )?duong cheo(?! [A-Z(])(?: (?:cua )?(?:(?:mat )?day|hinh vuong|hinh chu nhat)(?: (?:(?:[A-Z]\'?){4}))?)?')) {
            if (busy(m.index)) continue;
            const flat = /day|hinh vuong|hinh chu nhat/.test(m[0]);
            if (!flat && !solid.top.length) continue;
            const of = flat ? null : new RegExp(`^ (?:cua )?(?:(?:hinh|khoi) )?(?:lap phuong|hop(?: chu nhat)?)(?: ${SEG}${SEG}\\.${SEG}${SEG}${END})?(?: (?:da cho|nay|do))?`).exec(T.slice(m.index + m[0].length));
            const end = m.index + m[0].length + (of?.[0].length ?? 0);
            const d: [string, string] = [base[0], flat ? base[2] : solid.top[2]];
            const v = valueAt(end, 1, false);
            if (v) add(m.index, v.end, [{ k: 'len', s: d, v: v.v }]);
            else ask(m.index, end, { kind: 'length', a: d[0], b: d[1] } as never);
        }
    // ba kích thước của hình hộp chữ nhật
    if (solid && (solid.key === 'cuboid' || solid.box)) {
        const m = /(?:ba )?kich thuoc(?: lan luot)?(?: la| bang)?\s*|chieu dai, chieu rong(?: va|,) chieu cao(?: lan luot)?(?: la| bang)?\s*/.exec(T);
        if (m && !busy(m.index)) {
            const vs: Val[] = [];
            let j = m.index + m[0].length;
            while (vs.length < 3) {
                const v = readValue(S, j, 'a');
                if (!v) break;
                vs.push(v);
                const s = new RegExp(`^${SEP}`).exec(T.slice(v.end));
                j = v.end + (s ? s[0].length : 0);
                if (!s) break;
            }
            if (vs.length === 3) {
                if (vs.some((v) => v.pow > 0)) usesA = true;
                const L = solid.labels;
                add(m.index, vs[2].end, [
                    { k: 'len', s: [L[0], L[1]], v: vs[0].v },
                    { k: 'len', s: [L[0], L[3]], v: vs[1].v },
                    { k: 'len', s: [L[0], L[4]], v: vs[2].v }
                ]);
            }
        }
    }

    // ------------------------------------------------------------ 13. độ dài có tên: AB = BC = a, SA = 2AB, SM/SA = 2/3
    const termAt = (i: number): Term | null => {
        let j = skip(i),
            k = 1;
        const w = /^(?:(doi|hai|ba|bon|nam|sau)(?: lan)? |(mot nua|nua) )(?:do dai )?/.exec(T.slice(j));
        if (w) {
            k = w[2] ? 0.5 : ({ doi: 2, hai: 2, ba: 3, bon: 4, nam: 5, sau: 6 }[w[1]] ?? 1);
            j += w[0].length;
        } else {
            const c = readValue(S, j, '\u0000');
            if (c) {
                k = c.v;
                j = eat(c.end, /^(?:[·*×]|lan(?![a-z]))\s*(?:do dai )?/);
            }
        }
        j = eat(j, /^(?:(?:doan thang|doan|canh ben|canh day|canh|duong cheo|duong cao|do dai) )*/);
        const m = new RegExp(`^(${SEG})${END}`).exec(T.slice(skip(j)));
        if (!m) return null;
        const n = namesOf(m[1]);
        let end = skip(j) + m[0].length;
        let over: [string, string] | undefined;
        for (;;) {
            const r = T.slice(end);
            const q = new RegExp(`^\\s*[/:]\\s*(${SEG})${END}`).exec(r);
            if (q) {
                const s = namesOf(q[1]);
                over = [s[0], s[1]];
                end += q[0].length;
                break;
            }
            const d = /^\s*\/\s*(?:(\d+(?:[.,]\d+)?)?(?:√(\d+))?)(?=[^\d]|$)/.exec(r);
            if (d && (d[1] || d[2])) {
                k /= (d[1] ? Number(d[1].replace(',', '.')) : 1) * (d[2] ? Math.sqrt(Number(d[2])) : 1);
                end += d[0].length;
                continue;
            }
            const t = /^\s?[·*×.]?\s?(?=√|\(\d)/.exec(r);
            const v = t && readValue(S, end + t[0].length, '\u0000');
            if (t && v) {
                k *= v.v;
                end = v.end;
                continue;
            }
            break;
        }
        return { seg: [n[0], n[1]], k, ...(over ? { over } : {}), end };
    };
    for (const m of each('=|bang(?![a-z])|gap(?![a-z])|dai(?= [^a-z]|(?: a(?![a-z])))')) {
        const i = m.index;
        if (busy(i) || (m[0] === 'dai' && /(?:do|chieu) $/.test(T.slice(0, i)))) continue;
        const s = sent(i);
        const pre = T.slice(s, i);
        let j = i + m[0].length;
        // góc viết thiếu dấu mũ: "ABC = 60°"
        const a3 = new RegExp(`(?:^|[^A-Za-z'\\d.])((?:${NM}){3})\\s*$`).exec(pre);
        if (a3) {
            const d = readDegrees(S, j);
            if (d && /°\s*$/.test(S.slice(j, d.end))) {
                const p = namesOf(a3[1]) as [string, string, string];
                add(s + a3.index + a3[0].indexOf(a3[1]), d.end, [{ k: 'angle3', p, deg: d.v }]);
            }
            continue;
        }
        const l = LHS.exec(pre);
        if (!l) continue;
        const from = s + l.index + l[0].indexOf(l[1]);
        const multi = /^(?:(?:do dai )?(?:cac|hai|ba|bon)) /.test(l[1]) || /cung|deu|lan luot|tuong ung/.test(l[2]) || /^\s*nhau/.test(T.slice(j));
        // các vế trái
        let left: Term[] = [];
        let starts: number[] = [];
        for (let k = from; k < i; ) {
            const p = eat(k, new RegExp(`^${FWL}`));
            const t = termAt(p);
            if (!t || t.end > i) break;
            left.push(t);
            starts.push(k);
            const q = new RegExp(`^${SEP}`).exec(T.slice(t.end));
            if (!q) break;
            k = t.end + q[0].length;
        }
        if (!left.length) continue;
        if (!multi) {
            left = left.slice(-1);
            starts = starts.slice(-1);
        }
        const start = starts[0];
        const eqs: Eq[] = [];
        let end = i;
        if (/^\s*nhau/.test(T.slice(j)) && left.length > 1) {
            end = j + /^\s*nhau/.exec(T.slice(j))![0].length;
            for (const t of left.slice(1)) eqs.push({ k: 'rel', s: t.seg, u: left[0].seg, r: 1 });
        } else if (/lan luot|tuong ung/.test(l[2]) || /^\s*lan luot/.test(T.slice(j))) {
            j = eat(j, /^lan luot(?: la| bang)?\s*/);
            for (let k = 0; k < left.length; k++) {
                const v = readValue(S, j, 'a');
                if (!v) break;
                if (v.pow > 0) usesA = true;
                eqs.push({ k: 'len', s: left[k].seg, v: v.v });
                end = v.end;
                const q = new RegExp(`^${SEP}`).exec(T.slice(v.end));
                if (!q) break;
                j = v.end + q[0].length;
            }
            if (eqs.length !== left.length) continue;
        } else {
            const terms = [...left];
            let val: Val | null = null;
            for (;;) {
                const t = termAt(j);
                const v = t ? null : readValue(S, j, 'a');
                if (t) {
                    terms.push(t);
                    end = t.end;
                } else if (v) {
                    val = v;
                    end = v.end;
                } else break;
                const q = /^\s*(?:=|bang(?![a-z])(?! nhau))\s*/.exec(T.slice(end));
                if (!q) break;
                j = end + q[0].length;
            }
            if (terms.length === left.length && !val) continue;
            if (val && val.pow > 0) usesA = true;
            const ratios = terms.filter((t) => t.over);
            const plain = terms.filter((t) => !t.over);
            if (ratios.length) {
                if (!val || val.pow !== 0) continue;
                for (const t of ratios) eqs.push({ k: 'rel', s: t.seg, u: t.over!, r: val.v / t.k });
            } else if (val) {
                if (val.pow > 1.01) continue;
                for (const t of plain) eqs.push({ k: 'len', s: t.seg, v: val.v / t.k });
            } else {
                const ref = plain[left.length];
                for (const t of plain) if (t !== ref) eqs.push({ k: 'rel', s: t.seg, u: ref.seg, r: ref.k / t.k });
            }
        }
        if (eqs.length) add(start, end, eqs);
    }

    // "SA vuông góc với đáy và có độ dài bằng a": chủ ngữ là đoạn thẳng đứng trước động từ gần nhất
    for (const m of each('(?:, va|,|va)\\s+(?:(?:co )?do dai )?(?:bang|dai|la)(?![a-z])\\s*')) {
        if (busy(m.index)) continue;
        const v = valueAt(m.index + m[0].length, 1, false);
        if (!v || v.pow !== 1) continue;
        const own = [...T.slice(sent(m.index), m.index).matchAll(new RegExp(`(?:^|[^A-Za-z'\\d(])(${SEG})(?=\\s*(?:vuong|⊥|tao(?![a-z])|hop(?![a-z])|∥|song song))`, 'g'))].pop();
        if (!own) continue;
        const n = namesOf(own[1]);
        add(m.index, v.end, [{ k: 'len', s: [n[0], n[1]], v: v.v }], { text: `${own[1]} ${orig(m.index, v.end)}` });
    }

    // ------------------------------------------------------------ 14. câu hỏi độ dài: "Tính SA", "độ dài đoạn SC"
    for (const m of each(`(?:(?:tinh|tim)(?: theo a)?(?: (?:do dai|gia tri))?|do dai)(?: cua)?\\s*(?:(?:cac|hai) )?(?:(?:doan thang|doan|canh ben|canh day|canh|duong cheo|duong cao) )?(?=${SEG}${END})`)) {
        if (busy(m.index)) continue;
        const l = segList(m.index + m[0].length, 4);
        if (!l || VERB.test(T.slice(l.end)) !== false) {
            const t = l && T.slice(l.end);
            if (!l || !t || !/^\s*(?:bang|la)\s*[?.]?\s*$/.test(t)) continue;
        }
        const at = m.index + (/^(?:tinh|tim)/.exec(m[0])?.[0].length ?? 0);
        l.segs.forEach((s, k) => ask(k ? l.end : skip(at), l.end, { kind: 'length', a: s[0], b: s[1] } as never));
    }

    // ------------------------------------------------------------ 15. thiết diện
    for (const m of each('(?:dien tich )?(?:cua )?thiet dien(?![a-z])')) {
        const i = m.index;
        if (busy(i)) continue;
        const area = /dien tich/.test(m[0]);
        const s = sent(i);
        const stop = T.slice(i).search(/[.;?](?: |$)/);
        const e = stop < 0 ? T.length : i + stop;
        let pl: GRef | null = null;
        let end = i + m[0].length;
        if (disc && area) {
            const ax = /^ (?:qua|di qua|chua) truc/.exec(T.slice(end));
            let P = cutPts;
            if (ax || !P.length) {
                // thiết diện qua trục: thêm đầu kia của đường kính
                const b = solid.rim?.axial ? solid.rim.pts[1] : fresh(['B', 'C', 'D', 'M']);
                if (!cons.some((c) => c.c.name === b)) cons.push({ c: { kind: 'reflect', name: b, p: rim, across: { type: 'point', name: cO } }, at: i, end, text: '' });
                P = [cS, rim, b];
                if (solid.key === 'cylinder') {
                    const tb = solid.rim?.top?.[1] ?? `${b}'`;
                    if (!cons.some((c) => c.c.name === tb)) cons.push({ c: { kind: 'shift', name: tb, p: b, from: rim, to: rimTop }, at: i, end, text: '' });
                    P = [rim, b, tb, rimTop];
                }
            }
            end += ax?.[0].length ?? 0;
            end = eat(end, /^(?:(?:do|nay|tren|thu duoc|tao thanh) )*(?:cua (?:(?:hinh|khoi) (?:non|tru)|\([A-Z]\))(?: (?:da cho|nay|do))? ?)?(?:(?:khi )?(?:bi )?cat boi (?:mat phang )?(?:\((?:[A-Z]|[αβγ])\))?)?/);
            ask(i, end, { kind: 'area', pts: P } as never);
            continue;
        }
        for (const q of T.slice(s, e).matchAll(new RegExp(`\\((?:${NM}){3,8}\\)|\\((?:[A-Z]|[αβγ])\\)`, 'g'))) {
            const o = objAt(s + q.index);
            if (!o) continue;
            pl = o.ref;
            if (s + q.index > i) {
                end = o.end;
                break;
            }
        }
        if (!pl && planeDefs.length) pl = { type: 'named', name: planeDefs[planeDefs.length - 1].name };
        if (!pl) {
            const last = questions.find((q) => q.kind === 'section');
            if (last && area) (last as { what?: string }).what = 'area';
            if (last) mark(i, end);
            continue;
        }
        const p = concrete(pl);
        if (!p) continue;
        const ex = questions.find((q) => q.kind === 'section');
        if (ex) {
            if (area) (ex as { what?: string }).what = 'area';
            mark(i, end);
        } else ask(i, end, { kind: 'section', plane: p, what: area ? 'area' : 'shape' } as never);
    }
    for (const m of each(`phuong trinh (?:tong quat )?(?:cua )?mat phang\\s*(\\((?:${NM}){3}\\))`)) ask(m.index, m.index + m[0].length, { kind: 'planeEq', plane: { type: 'plane', pts: namesOf(m[1]) } } as never);

    // "Chứng minh M là trung điểm của SA" với M đã xác định ở chỗ khác: điều cần chứng minh, không phải phép dựng
    const isGoal = (i: number) => inClaim(i) || inProof(i);
    for (const c of [...cons]) {
        if (!isGoal(c.at) || !cons.some((x) => x.c.name === c.c.name && !isGoal(x.at))) continue;
        if (c.c.kind === 'ratio' && Number.isNaN(c.c.k)) continue;
        cons.splice(cons.indexOf(c), 1);
        goals.push({ at: c.at, text: c.text || orig(c.at, c.end), eqs: [{ k: 'is', name: c.c.name, c: c.c }], ...(inClaim(c.at) ? { label: blockOf(c.at)!.name } : {}) });
    }
    // mệnh đề "góc giữa SC và đáy là góc SCA": hai đại lượng bằng nhau
    const vague: string[] = [];
    for (const b of blocks) {
        const l = loose.filter((x) => x.at >= b.at && x.at < b.end).sort((x, y) => x.at - y.at);
        const ang = (k: string) => k === 'angle' || k === 'angle3' || k === 'dihedral';
        const two = l.length === 2 && (ang(l[0].q.kind) ? ang(l[1].q.kind) : l[1].q.kind === 'length') && /^\s*(?:chinh )?(?:la|bang|=)(?: (?:do dai|so do))?(?: (?:cua|doan|canh|duong cao))*\s*$/.test(T.slice(l[0].end, l[1].at));
        if (two) goals.push({ at: l[0].at, text: orig(l[0].at, l[1].end), eqs: [], same: [l[0].q, l[1].q], label: b.name });
        else for (const x of l) vague.push(x.q.text);
    }
    goals.sort((x, y) => x.at - y.at);
    // mặt phẳng có tên: kèm cách xác định để tính được giao điểm
    const define = (r: PRef) => {
        const d = r.type === 'named' ? planeDefs.find((x) => x.name === r.name) : null;
        if (r.type === 'named' && d) r.def = d.def;
    };
    for (const { c } of cons) {
        if (c.kind === 'linePlane') define(c.plane);
        else if (c.kind === 'project') define(c.target);
        else if (c.kind === 'reflect') define(c.across);
    }
    questions.sort((x, y) => (x.at ?? 0) - (y.at ?? 0));
    // "Tính … (làm tròn đến hàng phần trăm)": áp dụng cho câu hỏi cùng câu; ghi chú đứng riêng thì cho mọi câu hỏi trước nó, hoặc cho cả bài nếu đứng đầu
    for (const r of rounds) {
        const b = blockOf(r.at);
        const near = questions.filter((q) => (!b || blockOf(q.at!) === b) && q.at! < r.at);
        const own = near.filter((q) => q.at! >= sent(r.at));
        for (const q of own.length ? own : near.length || b ? near : questions) q.round ??= r.digits;
    }
    items.sort((x, y) => x.at - y.at);
    const left = leftovers(S, T, seen);
    const proofs = goals.map(({ at: _at, ...g }): PProof => g);
    return { solid, baseShapes, items, cons, planeDefs, questions, proofs, faces: cutPts.length ? [cutPts] : [], circles: ringAt ? planeDefs.filter((d) => d.def.kind === 'perpLine' && d.def.p === ringAt).map((d) => d.name) : [], unread: [...vague, ...left.map((x) => x.text)], marks: spans(S, T, [...done, ...items.map((x): [number, number] => [x.at, x.end]), ...cons.map((x): [number, number] => [x.at, x.end]), ...(solid && solid.end > solid.at ? [[solid.at, solid.end] as [number, number]] : [])], asked, left), usesA, metric: [...new Set([...T.matchAll(/(?:\d|\)) ?(cm|dm|mm|km|m)(?:²|³|\d)?(?![a-z\d])/g)].map((m) => m[1]))], solidText: solid?.say ?? (solid && solid.end > solid.at ? orig(solid.at, solid.end) : ''), names: [...new Set(namesOf(T))], given };
}

// ------------------------------------------------------------------ phần chưa đọc được

/** từ nối và từ không mang dữ kiện */
const IDLE = new Set(
    'cho biet goi co va voi la cua hinh khoi chop lang tru hop chu nhat lap phuong tu dien non cau day mat phang canh ben tinh theo a hay khi do da nay trong sao lan luot duong thang doan diem tam giac tu bang cac mot hai ba bon tai tren dinh so gia tri ket qua dap an dung sai duoi the nao nhieu bao can tim xac dinh rang thi ta duoc bai toan cau hoi goc giua khoang cach tich dien ung tuong thu ve o dau hoac khac moi chieu cao ban kinh tim hoi neu nhu sau dat ky hieu ki lay cung deu tung truong hop don vi do dai vuong ngoai tiep noi gian khong xet noi them minh hoa ra chung minh thoa man xet menh de khang phat bieu ket luan hay ý chon thi sinh trinh bay hinh ve nhau tat ca nam luc giac cheo thoi binh hanh hinh tron xoay cong thuc nua phan chia hoa biet boi khi quanh'.split(
        ' '
    )
);
/** từ khoá cho thấy đoạn chưa đọc có nội dung toán học, dù không có tên điểm hay số */
const KEY = /khoang cach (?:tu|giua)|goc (?:giua|o|tai|tao)|the tich (?:cua|khoi)|dien tich (?:cua|xung|toan|mat|day|tam|tu|thiet)|do dai (?:cua|doan|canh|duong)|ban kinh (?:cua|mat|duong|day)|duong cheo|ti so|lon nhat|nho nhat|cuc dai|cuc tieu|thay doi|di dong|quay|xoay quanh|song song|vuong goc|doi xung|phan giac|trung truc|tiep xuc|cach deu|quy tich|chu vi/;

/** đoạn chưa đọc nêu một số đo ("… bằng 60°", "cạnh a√2") hoặc hình dạng của một đa giác ("tam giác SCD vuông") */
function saysMore(S: string, T: string, i: number, j: number): boolean {
    for (const m of T.slice(i, j).matchAll(/(?:^|[^a-z])(?:bang|la|dai|cao|canh|=|:)(?![a-z])\s*(?=[\d√(a])/g)) {
        const k = i + m.index + m[0].length;
        if (readDegrees(S, k) || readValue(S, k)) return true;
    }
    return /(?:[A-Z]'?\d?){3,}\)?(?: (?:la|deu|cung|mot|tam giac|co))*(?: (?:vuong|can|deu))(?![a-z])|(?:tam giac|hinh) (?:vuong|can|deu|chu nhat|thoi|binh hanh|thang)[^.;]*[A-Z]{3,}/.test(T.slice(i, j));
}

/** Các đoạn để tô trên đề. Câu hỏi đè lên dữ kiện; đoạn chưa đọc chỉ là chỗ không ai nhận. */
function spans(S: string, T: string, given: [number, number][], asked: [number, number][], left: { at: number; end: number }[]): PMark[] {
    const KIND = ['', 'given', 'ask', 'left'] as const;
    const on = new Uint8Array(S.length);
    for (const x of left) on.fill(3, x.at, x.end);
    for (const [a, b] of given) on.fill(1, a, b);
    for (const [a, b] of asked) on.fill(2, a, b);
    const out: PMark[] = [];
    for (let i = 0; i < S.length; ) {
        let j = i;
        while (j < S.length && on[j] === on[i]) j++;
        // dấu cách, dấu câu và nhãn ý ở hai đầu không tô
        let a = i,
            b = j;
        while (a < b && (/[\s,.;:?!]/.test(S[a]) || ITEM.test(S[a]))) a++;
        while (b > a && /[\s,.;:?!]/.test(S[b - 1])) b--;
        const w = /^(?:cho|co|biet|goi|voi|va|khi do|gia su|rang)(?![a-z])\s*/.exec(T.slice(a, b));
        if (w && on[i] === 1) a += w[0].length;
        if (on[i] && b > a) out.push({ at: a, end: b, kind: KIND[on[i]] as PMark['kind'] });
        i = j;
    }
    return out;
}

function leftovers(S: string, T: string, seen: Uint8Array): { text: string; at: number; end: number }[] {
    const out: { text: string; at: number; end: number }[] = [];
    let a = 0;
    const flush = (b: number) => {
        // các đoạn liền nhau chưa đọc trong một mệnh đề
        let i = a;
        while (i < b) {
            while (i < b && seen[i]) i++;
            let j = i;
            while (j < b && !seen[j]) j++;
            if (j > i) {
                const t = T.slice(i, j);
                const words = (t.match(/[a-z]+/g) ?? []).filter((w) => !IDLE.has(w));
                const math = /[A-Z]|\d|=|√|π|[αβγφθ]/.test(t);
                if ((words.length && math) || KEY.test(t) || /=/.test(t) || saysMore(S, T, i, j)) {
                    const s = S.slice(i, j)
                        .replace(new RegExp(ITEM.source, 'g'), '')
                        .trim()
                        .replace(/^(?:(?:[,.;:)]|(?:và|có|biết|rằng|với|cho|gọi|thì|khi đó)(?=\s))\s*)+/i, '')
                        .replace(/[\s,.;:(]+$/, '');
                    if (s.length > 2 && !out.some((x) => x.text === s)) out.push({ text: s, at: i, end: j });
                }
            }
            i = j;
        }
        a = b;
    };
    for (let i = 0; i < T.length; i++) if (/[.;?!]/.test(T[i]) && (T[i + 1] === ' ' || i === T.length - 1) && !seen[i]) flush(i + 1);
    flush(T.length);
    return out;
}
