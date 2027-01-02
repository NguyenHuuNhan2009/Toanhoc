// Chuẩn hoá và kiểm tra cấu trúc câu hỏi, câu trả lời, đáp án chuẩn và quy tắc chấm.
import type {
    AnswerValue,
    GradingRule,
    Issue,
    PartialCreditRule,
    QuestionOptions,
    QuestionType,
    ShortAnswerRule
} from '../../shared/types.ts';
import { DEFAULT_SHORT_RULE, UNSUPPORTED_MARK } from '../../shared/types.ts';
import { badRequest } from '../lib/util.ts';

const str = (v: unknown, max = 20000) => (typeof v === 'string' ? v.slice(0, max) : '');
const KEY_RE = /^[A-Za-z0-9]{1,4}$/;

function items(v: unknown): { key: string; content: string }[] {
    if (!Array.isArray(v)) return [];
    const out: { key: string; content: string }[] = [];
    const seen = new Set<string>();
    for (const it of v.slice(0, 20)) {
        if (!it || typeof it !== 'object') continue;
        const key = str((it as { key?: unknown }).key, 8).trim();
        if (!KEY_RE.test(key) || seen.has(key)) throw badRequest(`Ký hiệu lựa chọn không hợp lệ hoặc bị trùng: "${key}"`);
        seen.add(key);
        out.push({ key, content: str((it as { content?: unknown }).content) });
    }
    return out;
}

export function emptyOptions(type: QuestionType): QuestionOptions {
    switch (type) {
        case 'single_choice':
            return { kind: 'single_choice', choices: ['A', 'B', 'C', 'D'].map((key) => ({ key, content: '' })) };
        case 'true_false':
            return { kind: 'true_false', statements: ['a', 'b', 'c', 'd'].map((key) => ({ key, content: '' })) };
        case 'matching':
            return {
                kind: 'matching',
                leftTitle: 'Cột A',
                rightTitle: 'Cột B',
                left: ['1', '2', '3'].map((key) => ({ key, content: '' })),
                right: ['a', 'b', 'c'].map((key) => ({ key, content: '' }))
            };
        case 'short_answer':
            return { kind: 'short_answer', inputHint: '', maxLength: 20 };
    }
}

export function normalizeOptions(type: QuestionType, raw: unknown): QuestionOptions {
    const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    switch (type) {
        case 'single_choice':
            return { kind: 'single_choice', choices: items(o.choices) };
        case 'true_false':
            return { kind: 'true_false', statements: items(o.statements) };
        case 'matching':
            return {
                kind: 'matching',
                leftTitle: str(o.leftTitle, 80) || 'Cột A',
                rightTitle: str(o.rightTitle, 80) || 'Cột B',
                left: items(o.left),
                right: items(o.right)
            };
        case 'short_answer': {
            const ml = Number(o.maxLength);
            return {
                kind: 'short_answer',
                inputHint: str(o.inputHint, 200),
                maxLength: Number.isFinite(ml) && ml >= 1 && ml <= 200 ? Math.round(ml) : 20
            };
        }
    }
}

export const QUESTION_TYPES: QuestionType[] = ['single_choice', 'true_false', 'matching', 'short_answer'];
export const isQuestionType = (v: unknown): v is QuestionType => QUESTION_TYPES.includes(v as QuestionType);

/**
 * Kiểm tra một câu trả lời (của thí sinh hoặc đáp án chuẩn) có đúng cấu trúc với câu hỏi không.
 * complete=true: yêu cầu đầy đủ (dùng cho đáp án chuẩn); false: cho phép trả lời một phần (bài làm).
 * Trả về câu trả lời đã chuẩn hoá, hoặc ném lỗi.
 */
export function normalizeAnswer(type: QuestionType, options: QuestionOptions, raw: unknown, complete: boolean): AnswerValue {
    const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    switch (type) {
        case 'single_choice': {
            const keys = options.kind === 'single_choice' ? options.choices.map((c) => c.key) : [];
            const choice = str(o.choice, 8);
            if (!keys.includes(choice)) throw badRequest(`Phương án "${choice}" không có trong câu hỏi.`);
            return { choice };
        }
        case 'true_false': {
            const keys = options.kind === 'true_false' ? options.statements.map((c) => c.key) : [];
            const vals = (o.values && typeof o.values === 'object' ? o.values : {}) as Record<string, unknown>;
            const values: Record<string, boolean> = {};
            for (const [k, v] of Object.entries(vals)) {
                if (!keys.includes(k)) throw badRequest(`Mệnh đề "${k}" không có trong câu hỏi.`);
                if (typeof v !== 'boolean') throw badRequest('Giá trị Đúng/Sai không hợp lệ.');
                values[k] = v;
            }
            if (complete && keys.some((k) => !(k in values))) throw badRequest('Đáp án Đúng/Sai phải có đủ các mệnh đề.');
            return { values };
        }
        case 'matching': {
            const left = options.kind === 'matching' ? options.left.map((c) => c.key) : [];
            const right = options.kind === 'matching' ? options.right.map((c) => c.key) : [];
            const ps = (o.pairs && typeof o.pairs === 'object' ? o.pairs : {}) as Record<string, unknown>;
            const pairs: Record<string, string> = {};
            for (const [k, v] of Object.entries(ps)) {
                if (!left.includes(k)) throw badRequest(`Ý "${k}" không có ở cột bên trái.`);
                if (typeof v !== 'string' || !right.includes(v)) throw badRequest(`Ý "${String(v)}" không có ở cột bên phải.`);
                pairs[k] = v;
            }
            if (complete && left.some((k) => !(k in pairs))) throw badRequest('Đáp án ghép hợp phải ghép đủ các ý ở cột trái.');
            return { pairs };
        }
        case 'short_answer': {
            const max = options.kind === 'short_answer' ? options.maxLength : 200;
            const text = str(o.text, 500);
            if (text.length > Math.max(max, 1) * 3) throw badRequest('Câu trả lời quá dài.');
            if (complete && !text.trim()) throw badRequest('Đáp án trả lời ngắn không được để trống.');
            return { text };
        }
    }
}

export function isBlankAnswer(type: QuestionType, a: AnswerValue | null | undefined): boolean {
    if (!a) return true;
    switch (type) {
        case 'single_choice':
            return !('choice' in a) || !a.choice;
        case 'true_false':
            return !('values' in a) || Object.keys(a.values).length === 0;
        case 'matching':
            return !('pairs' in a) || Object.keys(a.pairs).length === 0;
        case 'short_answer':
            return !('text' in a) || !a.text.trim();
    }
}

export function normalizeShortRule(raw: unknown): ShortAnswerRule {
    const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const b = (k: keyof ShortAnswerRule) => (typeof o[k] === 'boolean' ? (o[k] as boolean) : (DEFAULT_SHORT_RULE[k] as boolean));
    const tol = Number(o.tolerance);
    return {
        caseSensitive: b('caseSensitive'),
        ignoreSpaces: b('ignoreSpaces'),
        decimalCommaEquivalent: b('decimalCommaEquivalent'),
        numeric: b('numeric'),
        tolerance: Number.isFinite(tol) && tol >= 0 && tol < 1e9 ? tol : 0
    };
}

export function normalizeGradingRule(type: QuestionType, raw: unknown): GradingRule {
    const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    return type === 'short_answer' ? { shortAnswer: normalizeShortRule(o.shortAnswer) } : {};
}

export function normalizePartialRule(raw: unknown): PartialCreditRule {
    const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    if (o.mode === 'proportional') return { mode: 'proportional' };
    if (o.mode === 'tiers' && Array.isArray(o.tiers)) {
        const tiers = o.tiers.slice(0, 21).map((t) => Number(t));
        if (tiers.some((t) => !Number.isFinite(t) || t < 0)) throw badRequest('Bảng điểm từng phần chỉ gồm số không âm.');
        return { mode: 'tiers', tiers };
    }
    return { mode: 'none' };
}

/** Số ý của câu Đúng/Sai hoặc Ghép hợp (dùng cho điểm từng phần) */
export function itemCount(options: QuestionOptions): number {
    if (options.kind === 'true_false') return options.statements.length;
    if (options.kind === 'matching') return options.left.length;
    return 1;
}

export function partialRuleProblem(rule: PartialCreditRule, options: QuestionOptions, score: number | null): string | null {
    if (rule.mode !== 'tiers') return null;
    const n = itemCount(options);
    if (rule.tiers.length !== n + 1) return `Bảng điểm từng phần cần đúng ${n + 1} mức (đúng 0 đến ${n} ý).`;
    for (let i = 1; i < rule.tiers.length; i++) if (rule.tiers[i] < rule.tiers[i - 1]) return 'Bảng điểm từng phần phải tăng dần theo số ý đúng.';
    if (score !== null && Math.abs(rule.tiers[n] - score) > 1e-9) return `Mức đúng hết ${n} ý phải bằng điểm của câu (${score}).`;
    return null;
}

/** Vấn đề hiện tại của một câu hỏi (tính lại mỗi lần, khác với ghi chú lúc nhận diện file) */
export function liveIssues(q: {
    type: QuestionType;
    content: string;
    options: QuestionOptions;
    score: number | null;
    correctAnswer: AnswerValue | null;
    partialRule: PartialCreditRule;
}): Issue[] {
    const issues: Issue[] = [];
    const err = (code: Issue['code'], message: string) => issues.push({ code, message, severity: 'error' });
    if (!q.content.trim()) err('missing_content', 'Câu hỏi chưa có nội dung.');
    const o = q.options;
    if (o.kind === 'single_choice') {
        if (o.choices.length < 2) err('missing_options', 'Câu trắc nghiệm cần ít nhất 2 phương án.');
        else if (o.choices.some((c) => !c.content.trim())) err('missing_options', 'Có phương án chưa có nội dung.');
    } else if (o.kind === 'true_false') {
        if (o.statements.length < 1) err('missing_options', 'Câu Đúng/Sai cần ít nhất 1 mệnh đề.');
        else if (o.statements.some((c) => !c.content.trim())) err('missing_options', 'Có mệnh đề chưa có nội dung.');
    } else if (o.kind === 'matching') {
        if (o.left.length < 2 || o.right.length < 2) err('missing_options', 'Câu ghép hợp cần ít nhất 2 ý ở mỗi cột.');
        else if ([...o.left, ...o.right].some((c) => !c.content.trim())) err('missing_options', 'Có ý ghép chưa có nội dung.');
    }
    const allText = [q.content, ...(o.kind === 'single_choice' ? o.choices : o.kind === 'true_false' ? o.statements : o.kind === 'matching' ? [...o.left, ...o.right] : []).map((c) => c.content)].join('\n');
    if (allText.includes(UNSUPPORTED_MARK)) err('unsupported_media', `Còn chỗ đánh dấu ${UNSUPPORTED_MARK} (công thức/ảnh không hiển thị được): nhập lại rồi xoá dấu này.`);
    if (q.score === null || !(q.score > 0)) err('missing_score', 'Chưa đặt điểm cho câu hỏi.');
    if (!q.correctAnswer) err('missing_answer', 'Chưa có đáp án chuẩn.');
    else {
        try {
            normalizeAnswer(q.type, q.options, q.correctAnswer, true);
        } catch (e) {
            err('answer_invalid', `Đáp án không khớp câu hỏi: ${(e as Error).message}`);
        }
    }
    const pr = partialRuleProblem(q.partialRule, q.options, q.score);
    if (pr) err('answer_invalid', pr);
    return issues;
}
