// Tên hình viết như trong sách giáo khoa: chữ chỉ điểm và độ dài in nghiêng kiểu toán, chữ thường giữ nguyên.
// "S.ABCD · SA ⟂ (ABCD)" → S.ABCD, SA, ABCD in nghiêng.

import { memo, type ReactNode } from 'react';

/** tên điểm, tên hình viết hoa (có thể kèm dấu phẩy trên, ngoặc, toạ độ) hoặc một chữ cái đứng riêng */
const NAME = /^[([]*(?:[A-Z][A-Z']*(?:\.[A-Z][A-Z']*)?[²³]?(?:\([^)]*\))?|[a-z][²³]?)[)\],;:.?]*$/;
/** giá trị viết theo chữ: 2a, a√2, a³√2/3, 0,63a */
const VALUE = /^[([]*(?:\d+(?:,\d+)?)?[abcxhrR][²³]?(?:√\d+)?(?:\/\d+)?[)\],;:.?]*$/;
/** "a)", "b)" đầu dòng là thứ tự câu, không phải đại lượng */
const ITEM = /^[a-h]\)$/;
/** số, dấu tính, dấu so sánh: chỉ in kiểu toán khi đứng cạnh một tên */
const GLUE = /^(?:[+\-−=≤≥<>⟂⊥∥∩]|[0-9][0-9,.]*(?:[a-z]?[²³]?|√[0-9]+)|[a-z]?√[0-9]+)[)\],;:.?]*$/;

/** chữ cái nghiêng; dấu chấm, ngoặc, số để thẳng; dấu phẩy trên nâng lên như số mũ */
function mathWord(w: string, key: string): ReactNode {
    return (
        <span key={key} className="nota">
            {[...w.matchAll(/[A-Za-z]+|'+|[^A-Za-z']+/g)].map((m, i) => (/[A-Za-z]/.test(m[0]) ? <i key={i}>{m[0]}</i> : m[0][0] === "'" ? <sup key={i}>{'′'.repeat(m[0].length)}</sup> : <span key={i}>{m[0].replace(/⟂/g, '⊥')}</span>))}
        </span>
    );
}

export const Notation = memo(function Notation({ text }: { text: string }) {
    const words = text.split(/(\s+)/);
    const math = words.map((w, i) => (NAME.test(w) || VALUE.test(w)) && !(ITEM.test(w) && (i < 2 || words[i - 1].includes('\n'))));
    // dấu và số được kéo vào khi nằm sát một tên, lan dần theo chuỗi: 0 ≤ x ≤ 3
    for (const step of [1, -1])
        for (let i = step > 0 ? 0 : words.length - 1; i >= 0 && i < words.length; i += step) if (!math[i] && GLUE.test(words[i]) && math[i - 2 * step]) math[i] = true;
    return <>{words.map((w, i) => (math[i] ? mathWord(w, String(i)) : w))}</>;
});
