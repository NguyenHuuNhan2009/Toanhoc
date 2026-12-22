// Đề bài hiện lại như đã được tô bút dạ: dữ kiện đã dùng, điều được hỏi, chỗ chưa đọc được. Tên hình viết kiểu sách giáo khoa.

import { Fragment, memo } from 'react';
import type { ParsedProblem, PMark } from '../natural-language/parser';
import { ITEM, itemName } from '../natural-language/text';
import { Notation } from './Notation';

const LEGEND: [PMark['kind'], string][] = [
    ['given', 'Dữ kiện đã đọc'],
    ['ask', 'Câu hỏi'],
    ['left', 'Chưa đọc được']
];

interface Piece {
    text: string;
    kind?: PMark['kind'];
}

/** cắt đề thành các dòng (mỗi ý a, b, c… một dòng), mỗi dòng gồm các đoạn tô hoặc không tô */
export function markedLines({ text, marks }: NonNullable<ParsedProblem['read']>): { item?: string; pieces: Piece[] }[] {
    const lines: { item?: string; pieces: Piece[] }[] = [{ pieces: [] }];
    const put = (s: string, kind?: PMark['kind']) => {
        let from = 0;
        for (let i = 0; i <= s.length; i++) {
            if (i < s.length && !ITEM.test(s[i])) continue;
            const part = s.slice(from, i);
            if (part.trim()) lines[lines.length - 1].pieces.push({ text: part, kind });
            else if (part && lines[lines.length - 1].pieces.length) lines[lines.length - 1].pieces.push({ text: ' ' });
            if (i < s.length) lines.push({ item: itemName(s[i]), pieces: [] });
            from = i + 1;
        }
    };
    let i = 0;
    for (const m of marks) {
        put(text.slice(i, m.at));
        put(text.slice(m.at, m.end), m.kind);
        i = m.end;
    }
    put(text.slice(i));
    return lines.filter((l) => l.item || l.pieces.length);
}

export const ReadStatement = memo(function ReadStatement({ read }: { read: NonNullable<ParsedProblem['read']> }) {
    const has = (k: PMark['kind']) => read.marks.some((m) => m.kind === k);
    return (
        <div className="reading">
            {markedLines(read).map((l, i) => (
                <p key={i} className={l.item ? 'item' : undefined}>
                    {l.item && <b>{l.item})</b>}
                    <span>
                        {l.pieces.map((p, k) =>
                            p.kind ? (
                                <mark key={k} className={`hl-${p.kind}`}>
                                    <Notation text={p.text} />
                                </mark>
                            ) : (
                                <Fragment key={k}>
                                    <Notation text={p.text} />
                                </Fragment>
                            )
                        )}
                    </span>
                </p>
            ))}
            <div className="reading-legend">
                {LEGEND.filter(([k]) => has(k)).map(([k, label]) => (
                    <span key={k} className={`hl-${k}`}>
                        {label}
                    </span>
                ))}
            </div>
        </div>
    );
});
