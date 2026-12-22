import katex from 'katex';
import { memo, useMemo } from 'react';
import { Notation } from './Notation';

export const Tex = memo(function Tex({ children, display = false, className }: { children: string; display?: boolean; className?: string }) {
    const html = useMemo(() => {
        try {
            return katex.renderToString(children, { displayMode: display, throwOnError: false, strict: 'ignore', output: 'html' });
        } catch {
            return children.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        }
    }, [children, display]);
    return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});

/** Số kiểu Việt Nam và căn viết tay bên trong công thức: 1,5 → 1{,}5; a√2 → a\sqrt{2}. */
export function texFix(s: string): string {
    return s
        .replace(/(\d),(\d)/g, '$1{,}$2')
        .replace(/√(\d+)/g, '\\sqrt{$1}')
        .replace(/−/g, '-');
}

/** Văn bản có LaTeX nội tuyến trong $…$ */
export const RichText = memo(function RichText({ text, className }: { text: string; className?: string }) {
    const parts = useMemo(() => {
        const out: { tex: boolean; s: string }[] = [];
        const re = /\$([^$]+)\$/g;
        let last = 0;
        let m: RegExpExecArray | null;
        while ((m = re.exec(text))) {
            if (m.index > last) out.push({ tex: false, s: text.slice(last, m.index) });
            out.push({ tex: true, s: texFix(m[1]) });
            last = m.index + m[0].length;
        }
        if (last < text.length) out.push({ tex: false, s: text.slice(last) });
        return out;
    }, [text]);
    return (
        <span className={className}>
            {parts.map((p, i) => (p.tex ? <Tex key={i} className="k-inline">{p.s}</Tex> : <Notation key={i} text={p.s} />))}
        </span>
    );
});

/** Tách các đoạn \text{…} ở cấp ngoài cùng thành chữ thường để dòng dài tự xuống dòng. */
export function splitTexText(src: string): { tex: boolean; s: string }[] {
    const out: { tex: boolean; s: string }[] = [];
    let depth = 0,
        lr = 0,
        last = 0,
        i = 0;
    while (i < src.length) {
        const ch = src[i];
        if (ch === '\\') {
            if (src.startsWith('\\left', i) && !/[a-zA-Z]/.test(src[i + 5] ?? '')) lr++;
            else if (src.startsWith('\\right', i) && !/[a-zA-Z]/.test(src[i + 6] ?? '')) lr--;
            else if (depth === 0 && lr === 0 && src.startsWith('\\text{', i)) {
                let j = i + 6,
                    d = 1;
                while (j < src.length && d > 0) {
                    if (src[j] === '\\') j++;
                    else if (src[j] === '{') d++;
                    else if (src[j] === '}') d--;
                    j++;
                }
                if (d === 0) {
                    if (i > last) out.push({ tex: true, s: src.slice(last, i) });
                    out.push({ tex: false, s: src.slice(i + 6, j - 1).replace(/\\([{}%$&#_])/g, '$1') });
                    last = i = j;
                    continue;
                }
            }
            i += 2;
            continue;
        }
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
        i++;
    }
    if (last < src.length) out.push({ tex: true, s: src.slice(last) });
    return out.filter((p) => (p.tex ? p.s.replace(/\\[,;:! ]|\\quad|\\qquad|~/g, '').trim() !== '' : p.s !== ''));
}

/** Một bước lời giải: LaTeX trộn chữ, xuống dòng được. */
export const StepTex = memo(function StepTex({ children }: { children: string }) {
    const parts = useMemo(() => splitTexText(children), [children]);
    if (parts.length === 1 && parts[0].tex) return <Tex className="k-inline">{children}</Tex>;
    return (
        <span className="step-tex">
            {parts.map((p, i) => (p.tex ? <Tex key={i} className="k-inline">{p.s}</Tex> : <span key={i}><Notation text={p.s} /></span>))}
        </span>
    );
});
