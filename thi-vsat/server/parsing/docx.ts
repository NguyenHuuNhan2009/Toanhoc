// Trích xuất DOCX: đọc trực tiếp word/document.xml để giữ đúng thứ tự đoạn văn, bảng, ảnh và công thức.
// - Công thức Word (OMML) -> LaTeX; công thức MathType (ảnh WMF/EMF) -> chuyển sang PNG nếu máy chủ có LibreOffice,
//   nếu không thì đánh dấu để quản trị viên nhập lại.
// - Đánh số tự động của Word (Câu 1., A., B. ...) được tái tạo từ numbering.xml.
// - Ảnh nằm trong câu nào thì gắn vào câu đó (giữ vị trí trong luồng văn bản).
import JSZip from 'jszip';
import { attr, child, children, find, findAll, kids, parseXml, tagOf, textOf, type XNode } from './xml.ts';
import { ommlToLatex } from './omml.ts';
import type { ExtractedDoc, ExtractedImage, SourceLine } from './types.ts';
import { newId } from '../lib/util.ts';

interface NumLevel {
    fmt: string;
    text: string;
    start: number;
}

const SYMBOL_FONT: Record<number, string> = {
    0x22: '∀', 0x24: '∃', 0x44: 'Δ', 0x61: 'α', 0x62: 'β', 0x63: 'χ', 0x64: 'δ', 0x65: 'ε', 0x66: 'φ', 0x67: 'γ', 0x6c: 'λ',
    0x6d: 'μ', 0x70: 'π', 0x71: 'θ', 0x73: 'σ', 0x77: 'ω', 0xa3: '≤', 0xb3: '≥', 0xb9: '≠', 0xb1: '±', 0xa5: '∞', 0xae: '→',
    0xde: '⇒', 0xdb: '⇔', 0xce: '∈', 0xcf: '∉', 0xcc: '⊂', 0xc8: '∪', 0xc7: '∩', 0xc6: '∅', 0xb0: '°', 0xd6: '√', 0xf2: '∫',
    0xe5: '∑', 0xb4: '×', 0xb8: '÷', 0xbb: '≈', 0xba: '≡', 0x5e: '⊥', 0xd0: '∠', 0x2d: '−', 0x3d: '=', 0x2b: '+'
};

function toRoman(n: number): string {
    const map: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let s = '';
    for (const [v, r] of map) while (n >= v) (s += r), (n -= v);
    return s;
}
function toLetter(n: number): string {
    let s = '';
    while (n > 0) {
        const m = (n - 1) % 26;
        s = String.fromCharCode(65 + m) + s;
        n = Math.floor((n - 1) / 26);
    }
    return s;
}
function formatNum(n: number, fmt: string): string {
    switch (fmt) {
        case 'upperLetter':
            return toLetter(n);
        case 'lowerLetter':
            return toLetter(n).toLowerCase();
        case 'upperRoman':
            return toRoman(n);
        case 'lowerRoman':
            return toRoman(n).toLowerCase();
        case 'decimalZero':
            return n < 10 ? `0${n}` : String(n);
        case 'bullet':
        case 'none':
            return '';
        default:
            return String(n);
    }
}

class Numbering {
    private abstract = new Map<string, Map<number, NumLevel>>();
    private nums = new Map<string, { abs: string; overrides: Map<number, number> }>();
    private counters = new Map<string, number[]>();
    styleNum = new Map<string, { numId: string; ilvl: number }>();

    constructor(numberingXml: XNode[] | null, stylesXml: XNode[] | null) {
        const root = numberingXml?.find((n) => tagOf(n) === 'w:numbering');
        for (const a of children(root, 'w:abstractNum')) {
            const levels = new Map<number, NumLevel>();
            for (const l of children(a, 'w:lvl')) {
                levels.set(Number(attr(l, 'w:ilvl') ?? 0), {
                    fmt: attr(child(l, 'w:numFmt'), 'w:val') ?? 'decimal',
                    text: attr(child(l, 'w:lvlText'), 'w:val') ?? '',
                    start: Number(attr(child(l, 'w:start'), 'w:val') ?? 1)
                });
            }
            this.abstract.set(attr(a, 'w:abstractNumId') ?? '', levels);
        }
        for (const n of children(root, 'w:num')) {
            const overrides = new Map<number, number>();
            for (const o of children(n, 'w:lvlOverride')) {
                const so = child(o, 'w:startOverride');
                if (so) overrides.set(Number(attr(o, 'w:ilvl') ?? 0), Number(attr(so, 'w:val') ?? 1));
            }
            this.nums.set(attr(n, 'w:numId') ?? '', { abs: attr(child(n, 'w:abstractNumId'), 'w:val') ?? '', overrides });
        }
        const sroot = stylesXml?.find((n) => tagOf(n) === 'w:styles');
        for (const s of children(sroot, 'w:style')) {
            const numPr = child(child(s, 'w:pPr'), 'w:numPr');
            const numId = attr(child(numPr, 'w:numId'), 'w:val');
            if (numId) this.styleNum.set(attr(s, 'w:styleId') ?? '', { numId, ilvl: Number(attr(child(numPr, 'w:ilvl'), 'w:val') ?? 0) });
        }
    }

    label(numId: string, ilvl: number): string {
        const num = this.nums.get(numId);
        if (!num || numId === '0') return '';
        const levels = this.abstract.get(num.abs);
        const lvl = levels?.get(ilvl);
        if (!levels || !lvl) return '';
        let c = this.counters.get(numId);
        if (!c) {
            c = [];
            this.counters.set(numId, c);
        }
        const startOf = (i: number) => num.overrides.get(i) ?? levels.get(i)?.start ?? 1;
        c[ilvl] = c[ilvl] === undefined ? startOf(ilvl) : c[ilvl] + 1;
        for (let i = ilvl + 1; i < 9; i++) c[i] = undefined as unknown as number;
        if (lvl.fmt === 'bullet') return '';
        return lvl.text.replace(/%(\d)/g, (_, d: string) => {
            const i = Number(d) - 1;
            const v = c![i] ?? startOf(i);
            return formatNum(v, levels.get(i)?.fmt ?? 'decimal');
        });
    }
}

const IMG_MIME: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    bmp: 'image/bmp',
    webp: 'image/webp',
    tif: 'image/tiff',
    tiff: 'image/tiff',
    wmf: 'image/wmf',
    emf: 'image/emf',
    svg: 'image/svg+xml'
};

export async function extractDocx(buf: Buffer): Promise<ExtractedDoc> {
    const zip = await JSZip.loadAsync(buf);
    const read = async (p: string) => (zip.file(p) ? await zip.file(p)!.async('string') : null);
    const docXml = await read('word/document.xml');
    if (!docXml) throw new Error('File DOCX không hợp lệ (thiếu word/document.xml).');
    const doc = parseXml(docXml);
    const relsXml = await read('word/_rels/document.xml.rels');
    const rels = new Map<string, string>();
    if (relsXml) {
        const root = parseXml(relsXml).find((n) => tagOf(n) === 'Relationships');
        for (const r of children(root, 'Relationship')) rels.set(attr(r, 'Id') ?? '', attr(r, 'Target') ?? '');
    }
    const numberingXml = await read('word/numbering.xml');
    const stylesXml = await read('word/styles.xml');
    const numbering = new Numbering(numberingXml ? parseXml(numberingXml) : null, stylesXml ? parseXml(stylesXml) : null);

    const result: ExtractedDoc = { lines: [], images: [], pages: [], warnings: [], ocrPages: 0 };
    const imageByRel = new Map<string, ExtractedImage>();
    let mathCount = 0;
    let oleEquations = 0;

    const imageToken = async (relId: string | undefined, isEquation: boolean): Promise<string> => {
        if (!relId) return '';
        let img = imageByRel.get(relId);
        if (!img) {
            const target = rels.get(relId);
            if (!target || /^https?:/i.test(target)) return '';
            const p = target.startsWith('/') ? target.slice(1) : `word/${target.replace(/^\.\//, '')}`;
            const f = zip.file(p);
            if (!f) return '';
            const data = Buffer.from(await f.async('uint8array'));
            const ext = (p.split('.').pop() || '').toLowerCase();
            const mime = IMG_MIME[ext] ?? 'application/octet-stream';
            img = { tempId: newId(), data, mime, width: null, height: null };
            if (['image/wmf', 'image/emf', 'image/tiff', 'image/svg+xml', 'application/octet-stream'].includes(mime))
                img.unsupported = isEquation ? 'Công thức MathType (ảnh WMF/EMF)' : `Ảnh định dạng ${ext.toUpperCase()}`;
            imageByRel.set(relId, img);
            result.images.push(img);
        }
        return `![${isEquation ? 'công thức' : 'hình'}](media:${img.tempId})`;
    };

    // ---- duyệt nội dung một đoạn văn: trả về chuỗi (có thể chứa \n do ngắt dòng) ----
    const runText = async (r: XNode): Promise<string> => {
        const rPr = child(r, 'w:rPr');
        const va = attr(child(rPr, 'w:vertAlign'), 'w:val');
        let s = '';
        for (const c of kids(r)) {
            const t = tagOf(c);
            if (t === 'w:t') s += textOf(c).replace(/\$/g, '\\$');
            else if (t === 'w:tab' || t === 'w:ptab') s += '\t';
            else if (t === 'w:br' || t === 'w:cr') s += '\n';
            else if (t === 'w:noBreakHyphen') s += '-';
            else if (t === 'w:sym') {
                const code = parseInt(attr(c, 'w:char') ?? '', 16);
                const font = (attr(c, 'w:font') ?? '').toLowerCase();
                if (font.includes('symbol') && Number.isFinite(code)) s += SYMBOL_FONT[code >= 0xf000 ? code - 0xf000 : code] ?? '';
            } else if (t === 'w:drawing') {
                const blip = find(c, 'a:blip');
                s += await imageToken(attr(blip, 'r:embed') ?? attr(blip, 'r:link'), false);
                // khung chữ (text box) bên trong hình vẽ
                for (const tx of findAll(c, 'w:txbxContent')) s += '\n' + (await blockText(kids(tx))) + '\n';
            } else if (t === 'w:pict') {
                const im = find(c, 'v:imagedata');
                if (im) s += await imageToken(attr(im, 'r:id'), false);
                for (const tx of findAll(c, 'w:txbxContent')) s += '\n' + (await blockText(kids(tx))) + '\n';
            } else if (t === 'w:object') {
                const ole = find(c, 'o:OLEObject');
                const prog = attr(ole, 'ProgID') ?? '';
                const isEq = /Equation|DSMT|MathType/i.test(prog);
                if (isEq) oleEquations++;
                const im = find(c, 'v:imagedata');
                if (im) s += await imageToken(attr(im, 'r:id'), isEq);
            } else if (t === 'mc:AlternateContent') {
                const choice = child(c, 'mc:Choice') ?? child(c, 'mc:Fallback');
                for (const x of kids(choice)) s += await runText({ 'w:r': [x] } as XNode);
            }
        }
        if (s && (va === 'superscript' || va === 'subscript') && !s.includes('![') && s.trim()) {
            return va === 'superscript' ? `$^{${s.trim()}}$` : `$_{${s.trim()}}$`;
        }
        return s;
    };

    const inlineText = async (nodes: XNode[]): Promise<string> => {
        let s = '';
        let inField = false; // bỏ qua mã trường (instrText) giữa fldChar begin..separate
        for (const n of nodes) {
            const t = tagOf(n);
            if (t === 'w:r') {
                const fc = child(n, 'w:fldChar');
                if (fc) {
                    const type = attr(fc, 'w:fldCharType');
                    if (type === 'begin') inField = true;
                    else if (type === 'separate' || type === 'end') inField = false;
                    continue;
                }
                if (inField || child(n, 'w:instrText')) continue;
                s += await runText(n);
            } else if (t === 'm:oMath') {
                const tex = ommlToLatex(n);
                mathCount++;
                if (tex) s += `$${tex}$`;
            } else if (t === 'm:oMathPara') {
                for (const m of children(n, 'm:oMath')) {
                    const tex = ommlToLatex(m);
                    mathCount++;
                    if (tex) s += `\n$$${tex}$$\n`;
                }
            } else if (['w:hyperlink', 'w:smartTag', 'w:customXml', 'w:fldSimple', 'w:ins', 'w:moveTo', 'w:bdo', 'w:dir'].includes(t)) {
                s += await inlineText(kids(n));
            } else if (t === 'w:sdt') {
                s += await inlineText(kids(child(n, 'w:sdtContent')));
            }
        }
        return s;
    };

    const paragraphText = async (p: XNode): Promise<string> => {
        const pPr = child(p, 'w:pPr');
        let prefix = '';
        const numPr = child(pPr, 'w:numPr');
        const numId = attr(child(numPr, 'w:numId'), 'w:val');
        if (numId) prefix = numbering.label(numId, Number(attr(child(numPr, 'w:ilvl'), 'w:val') ?? 0));
        else {
            const style = attr(child(pPr, 'w:pStyle'), 'w:val');
            const sn = style ? numbering.styleNum.get(style) : undefined;
            if (sn) prefix = numbering.label(sn.numId, sn.ilvl);
        }
        const body = await inlineText(kids(p).filter((k) => tagOf(k) !== 'w:pPr'));
        return prefix ? `${prefix} ${body}` : body;
    };

    const cellText = async (tc: XNode): Promise<string> => {
        const parts: string[] = [];
        for (const k of kids(tc)) {
            const t = tagOf(k);
            if (t === 'w:p') parts.push((await paragraphText(k)).replace(/\n+/g, ' '));
            else if (t === 'w:tbl') parts.push(await tableAsText(k, ' '));
        }
        return parts.filter((x) => x.trim()).join(' ').replace(/\|/g, '/').replace(/[\t ]+/g, ' ').trim();
    };

    const tableRows = async (tbl: XNode): Promise<string[][]> => {
        const rows: string[][] = [];
        for (const tr of children(tbl, 'w:tr')) {
            const cells: string[] = [];
            for (const tc of kids(tr)) {
                if (tagOf(tc) === 'w:tc') cells.push(await cellText(tc));
                else if (tagOf(tc) === 'w:sdt') for (const x of children(child(tc, 'w:sdtContent'), 'w:tc')) cells.push(await cellText(x));
            }
            if (cells.some((c) => c)) rows.push(cells);
        }
        return rows;
    };

    const tableAsText = async (tbl: XNode, sep: string) => (await tableRows(tbl)).map((r) => r.join(' ')).join(sep);

    // text box: nội dung nhiều đoạn
    const blockText = async (nodes: XNode[]): Promise<string> => {
        const parts: string[] = [];
        for (const n of nodes) if (tagOf(n) === 'w:p') parts.push(await paragraphText(n));
        return parts.join('\n');
    };

    const pushText = (s: string) => {
        for (const line of s.split('\n')) {
            const t = line.replace(/\u00a0/g, ' ').replace(/\t/g, '  ').replace(/ {3,}/g, '  ').trimEnd();
            if (t.trim()) result.lines.push({ text: t.trim(), origin: 'docx' });
        }
    };

    const walk = async (nodes: XNode[]) => {
        for (const n of nodes) {
            const t = tagOf(n);
            if (t === 'w:p') pushText(await paragraphText(n));
            else if (t === 'w:tbl') {
                const rows = await tableRows(n);
                for (const r of rows) result.lines.push({ text: `| ${r.join(' | ')} |`, origin: 'docx', table: true } as SourceLine);
            } else if (t === 'w:sdt') await walk(kids(child(n, 'w:sdtContent')));
            else if (t === 'w:customXml' || t === 'w:ins') await walk(kids(n));
        }
    };

    const body = find(doc.find((n) => tagOf(n) === 'w:document'), 'w:body');
    await walk(kids(body));

    if (mathCount) result.warnings.push(`Đã chuyển ${mathCount} công thức Word (Equation) sang LaTeX.`);
    if (oleEquations) result.warnings.push(`Có ${oleEquations} công thức MathType/Equation 3.0 dạng ảnh: sẽ chuyển sang PNG nếu máy chủ có LibreOffice, nếu không cần nhập lại bằng LaTeX.`);
    return result;
}
