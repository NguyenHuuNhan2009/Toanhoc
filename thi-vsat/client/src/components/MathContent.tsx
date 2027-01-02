// Hiển thị nội dung câu hỏi: văn bản, công thức KaTeX ($...$, $$...$$), ảnh (giữ tỉ lệ), bảng.
import { memo, useMemo, type ReactNode } from 'react';
import katex from 'katex';
import { parseContent, type Block, type Inline } from '@shared/content.ts';
import { UNSUPPORTED_MARK } from '@shared/types.ts';
import { mediaUrl } from '../lib/api.ts';
import { cx } from '../lib/format.ts';

const cache = new Map<string, string>();
function renderMath(tex: string, display: boolean): string {
    const k = (display ? 'D' : 'I') + tex;
    const hit = cache.get(k);
    if (hit !== undefined) return hit;
    let html: string;
    try {
        html = katex.renderToString(tex, { displayMode: display, throwOnError: true, strict: 'ignore', trust: false, output: 'htmlAndMathml' });
    } catch {
        html = `<span class="math-error" title="Công thức chưa đúng cú pháp LaTeX">${escapeHtml(display ? `$$${tex}$$` : `$${tex}$`)}</span>`;
    }
    if (cache.size > 3000) cache.clear();
    cache.set(k, html);
    return html;
}

function escapeHtml(s: string) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Văn bản thường: tô nổi dấu "cần nhập lại" để quản trị viên thấy */
function Text({ v }: { v: string }) {
    if (!v.includes(UNSUPPORTED_MARK)) return <>{v}</>;
    const parts = v.split(UNSUPPORTED_MARK);
    return (
        <>
            {parts.map((p, i) => (
                <span key={i}>
                    {p}
                    {i < parts.length - 1 && <span className="unsupported">{UNSUPPORTED_MARK}</span>}
                </span>
            ))}
        </>
    );
}

function Inlines({ items }: { items: Inline[] }): ReactNode {
    return items.map((it, i) => {
        switch (it.t) {
            case 'text':
                return <Text key={i} v={it.v} />;
            case 'br':
                return <br key={i} />;
            case 'bold':
                return (
                    <strong key={i} className="font-semibold">
                        <Inlines items={it.v} />
                    </strong>
                );
            case 'math':
                return <span key={i} dangerouslySetInnerHTML={{ __html: renderMath(it.v, false) }} />;
            case 'image':
                return <img key={i} className="qimg-inline" src={mediaUrl(it.id)} alt={it.alt || 'Hình'} loading="lazy" />;
        }
    });
}

function BlockView({ b }: { b: Block }) {
    switch (b.t) {
        case 'para':
            return (
                <p>
                    <Inlines items={b.v} />
                </p>
            );
        case 'display':
            return <div className="qblock" dangerouslySetInnerHTML={{ __html: renderMath(b.v, true) }} />;
        case 'image':
            return (
                <figure className="qblock">
                    <img className="qimg" src={mediaUrl(b.id)} alt={b.alt || 'Hình minh hoạ'} loading="lazy" />
                </figure>
            );
        case 'table':
            return (
                <div className="qblock overflow-x-auto">
                    <table>
                        {b.header && (
                            <thead>
                                <tr>
                                    {b.header.map((c, i) => (
                                        <th key={i}>
                                            <Inlines items={c} />
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                        )}
                        <tbody>
                            {b.rows.map((r, i) => (
                                <tr key={i}>
                                    {r.map((c, j) => (
                                        <td key={j}>
                                            <Inlines items={c} />
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            );
    }
}

export const MathContent = memo(function MathContent({ src, className, inline }: { src: string; className?: string; inline?: boolean }) {
    const blocks = useMemo(() => parseContent(src), [src]);
    if (inline && blocks.length === 1 && blocks[0].t === 'para')
        return (
            <span className={cx('qcontent', className)}>
                <Inlines items={blocks[0].v} />
            </span>
        );
    return (
        <div className={cx('qcontent', className)}>
            {blocks.map((b, i) => (
                <BlockView key={i} b={b} />
            ))}
        </div>
    );
});
