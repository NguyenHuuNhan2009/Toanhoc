// Thẻ lời giải trong video: cùng nội dung và cùng nhịp hiện như thẻ của trình chiếu
// (giả thiết hiện lần lượt, công thức, từng bước, kết quả, tổng kết), nhưng không có nút bấm.

import katex from 'katex';
import { isLetterUnit } from '../geometry-core/exact';
import type { ComputedMap, Id } from '../geometry-core/types';
import type { Shot } from '../present/script';
import type { Goal } from '../relations/goals';
import { splitTexText, texFix } from '../ui/Katex';
import { answerLatex } from '../ui/format';

/** những phần của thẻ đã hiện tại một thời điểm trong cảnh */
export interface Reveal {
    facts: number;
    formula: boolean;
    steps: number;
    result: boolean;
    /** kết luận đúng/sai của mệnh đề, điều cần chứng minh */
    verdict: boolean;
    /** số dòng của cảnh tổng kết: kết luận trước, rồi các đáp số */
    summary: number;
}

/** nhịp hiện giống trình chiếu: giả thiết thứ i lúc 0,5 + 0,6i giây, công thức lúc 0,9 giây, tổng kết 0,3 + 0,5i */
export function revealAt(shot: Shot, t: number, summaryCount: number): Reveal {
    const count = (n: number, at: (i: number) => number) => {
        let k = 0;
        while (k < n && t >= at(k)) k++;
        return k;
    };
    return {
        facts: count(shot.lines?.length ?? 0, (i) => 0.5 + i * 0.6),
        formula: t >= 0.9,
        steps: shot.stepAt ? shot.stepAt.filter((x) => t >= x).length : 0,
        result: shot.resultAt != null && t >= shot.resultAt,
        verdict: shot.verdictAt != null && t >= shot.verdictAt,
        summary: count(summaryCount, (i) => 0.3 + i * 0.5)
    };
}

export const revealKey = (shot: Shot, r: Reveal) => `${shot.key}|${r.facts}|${r.formula ? 1 : 0}|${r.steps}|${r.result ? 1 : 0}|${r.verdict ? 1 : 0}|${r.summary}`;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function tex(s: string, display = false): string {
    try {
        return katex.renderToString(s, { displayMode: display, throwOnError: false, strict: 'ignore', output: 'html' });
    } catch {
        return esc(s);
    }
}

/** như RichText: chữ thường xen công thức trong $…$ */
function rich(text: string): string {
    let out = '';
    let last = 0;
    for (const m of text.matchAll(/\$([^$]+)\$/g)) {
        const i = m.index ?? 0;
        if (i > last) out += `<span>${esc(text.slice(last, i))}</span>`;
        out += `<span class="k-inline">${tex(texFix(m[1]))}</span>`;
        last = i + m[0].length;
    }
    if (last < text.length) out += `<span>${esc(text.slice(last))}</span>`;
    return out;
}

/** như StepTex: một bước lời giải, các đoạn \text{…} tách ra để dòng dài tự xuống dòng */
function step(s: string): string {
    const parts = splitTexText(s);
    if (parts.length === 1 && parts[0].tex) return `<span class="k-inline">${tex(s)}</span>`;
    return `<span class="step-tex">${parts.map((p) => (p.tex ? `<span class="k-inline">${tex(p.s)}</span>` : `<span>${esc(p.s)}</span>`)).join('')}</span>`;
}

const CHECK = '<svg class="v-check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

const valueTex = (computed: ComputedMap, id: Id, unit: string) => {
    const c = computed[id];
    if (!c || c.k !== 'measure' || !c.result.ok) return null;
    const r = c.result;
    return { title: r.title, tex: answerLatex(r, unit) };
};

/** các dòng của cảnh tổng kết: kết luận về các mệnh đề, rồi các phép đo có kết quả */
export function summaryItems(shot: Shot, computed: ComputedMap, unit: string): ({ goal: Goal } | { title: string; tex: string })[] {
    return [...(shot.goals ?? []).map((goal) => ({ goal })), ...(shot.summary ?? []).map((id) => valueTex(computed, id, unit)).filter((v): v is { title: string; tex: string } => !!v)];
}

const SIGN: Record<string, string> = {
    ok: '<path d="M20 6 9 17l-5-5"/>',
    err: '<path d="M18 6 6 18M6 6l12 12"/>',
    warn: '<path d="M12 5v8M12 18.5v.5"/>',
    '': '<path d="M5 12h14"/>'
};
const word = (g: Goal) =>
    `<b class="v-word ${g.tone}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${SIGN[g.tone]}</svg>${esc(g.word)}</b>`;
const up = (s: string) => s && s[0].toUpperCase() + s.slice(1);

/** mã HTML của thẻ ở trạng thái r */
export function cardHtml(shot: Shot, r: Reveal, computed: ComputedMap, unit: string): string {
    let h = `<div class="v-kicker">${esc(shot.kicker)}</div><h2>${esc(shot.title)}</h2>`;
    // lời nhắc "xoay hình…" của trình chiếu không hợp với video: mời người xem tự mở ứng dụng
    const text = shot.key === 'summary' && shot.text ? 'Mở MASTER GEOMETRY 3D để tự xoay hình, kéo đỉnh và tính thêm.' : shot.text;
    if (text) h += `<p class="${shot.key === 'intro' ? 'v-quote' : 'v-lead'}">${rich(text)}</p>`;
    if (shot.lines && r.facts > 0)
        h += `<ul class="v-facts">${shot.lines
            .slice(0, r.facts)
            .map((l) => `<li>${CHECK}<span>${rich(l)}</span></li>`)
            .join('')}</ul>`;
    const m = shot.measure ? computed[shot.measure] : null;
    const res = m && m.k === 'measure' ? m.result : null;
    if (!res && shot.note && r.formula) h += `<p class="v-note">${esc(shot.note)}</p>`;
    if (res) {
        if (res.formula && r.formula) h += `<div class="v-formula"><span class="v-label">Công thức</span>${tex(res.formula, true)}</div>`;
        if (res.steps.length > 0 && isLetterUnit(unit) && r.steps > 0) h += `<p class="v-unit">Các bước tính với ${esc(unit)} = 1; kết quả ghi kèm đơn vị ${esc(unit)}.</p>`;
        if (r.steps > 0)
            h += `<div class="v-steps">${res.steps
                .slice(0, r.steps)
                .map((s, i) => `<div class="v-step"><span class="v-n">${i + 1}.</span><div>${step(s)}</div></div>`)
                .join('')}</div>`;
        if (r.result) h += `<div class="v-answer"><span class="v-label">Kết quả</span>${tex(answerLatex(res, unit), true)}</div>`;
        if (r.result && shot.note) h += `<p class="v-note">${esc(shot.note)}</p>`;
    }
    if (shot.goal && r.verdict)
        h += `<div class="v-verdict ${shot.goal.tone}">${word(shot.goal)}${shot.goal.why && shot.goal.measures.length !== 1 ? `<div>${rich(up(shot.goal.why))}</div>` : ''}${shot.goal.claim ? '' : '<div class="v-muted">Kiểm tra bằng tọa độ trên hình; bài làm vẫn cần lập luận chứng minh.</div>'}</div>`;
    if (shot.summary) {
        const items = summaryItems(shot, computed, unit).slice(0, r.summary);
        let n = 0;
        if (items.length)
            h += `<div class="v-summary">${items
                .map((v) =>
                    'goal' in v
                        ? `<div class="v-goal"><div>${v.goal.label ? `<b>${esc(v.goal.label)})</b> ` : ''}${rich(v.goal.text)}</div>${word(v.goal)}</div>`
                        : `<div class="v-sum"><span class="v-n">${++n}.</span><div><div class="v-muted">${esc(v.title)}</div>${tex(v.tex)}</div></div>`
                )
                .join('')}</div>`;
        h += `<p class="v-made">Dựng bằng MASTER GEOMETRY 3D — Không chỉ nhìn hình, hãy tương tác với hình.</p>`;
    }
    return h;
}
