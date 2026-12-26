// Tiện ích duyệt XML (fast-xml-parser, chế độ giữ thứ tự phần tử)
import { XMLParser } from 'fast-xml-parser';

export type XNode = Record<string, unknown>;

const parser = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    trimValues: false,
    parseTagValue: false,
    parseAttributeValue: false,
    processEntities: true,
    htmlEntities: false
});

export function parseXml(xml: string): XNode[] {
    return parser.parse(xml) as XNode[];
}

export function tagOf(n: XNode): string {
    for (const k of Object.keys(n)) if (k !== ':@') return k;
    return '';
}

export function kids(n: XNode | undefined): XNode[] {
    if (!n) return [];
    const v = n[tagOf(n)];
    return Array.isArray(v) ? (v as XNode[]) : [];
}

export function attr(n: XNode | undefined, name: string): string | undefined {
    const a = n?.[':@'] as Record<string, string> | undefined;
    return a?.[`@_${name}`];
}

export function child(n: XNode | undefined, tag: string): XNode | undefined {
    return kids(n).find((c) => tagOf(c) === tag);
}

export function children(n: XNode | undefined, tag: string): XNode[] {
    return kids(n).filter((c) => tagOf(c) === tag);
}

/** Tìm phần tử con cháu đầu tiên có tên tag */
export function find(n: XNode | undefined, tag: string): XNode | undefined {
    if (!n) return undefined;
    for (const c of kids(n)) {
        if (tagOf(c) === tag) return c;
        const r = find(c, tag);
        if (r) return r;
    }
    return undefined;
}

export function findAll(n: XNode | undefined, tag: string, out: XNode[] = []): XNode[] {
    if (!n) return out;
    for (const c of kids(n)) {
        if (tagOf(c) === tag) out.push(c);
        findAll(c, tag, out);
    }
    return out;
}

export function textOf(n: XNode | undefined): string {
    if (!n) return '';
    let s = '';
    for (const c of kids(n)) {
        if ('#text' in c) s += String(c['#text']);
        else s += textOf(c);
    }
    return s;
}
