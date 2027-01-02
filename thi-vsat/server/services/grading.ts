// GradingService: so sánh câu trả lời với đáp án chuẩn theo đúng dạng câu hỏi và quy tắc chấm.
// Chỉ chạy ở máy chủ. Đáp án chuẩn đọc từ ảnh chụp phiên bản đề (exam_version_keys).
import type {
    AnswerValue,
    GradingRule,
    PartialCreditRule,
    QuestionOptions,
    QuestionOutcome,
    QuestionType,
    RoundingRule,
    ShortAnswerRule
} from '../../shared/types.ts';
import { DEFAULT_SHORT_RULE } from '../../shared/types.ts';
import { roundScore, sumScores } from '../lib/util.ts';
import { isBlankAnswer, itemCount } from './question-model.ts';

export interface KeyForGrading {
    correctAnswer: AnswerValue;
    acceptedAnswers: string[];
    gradingRule: GradingRule;
    partialCreditRule: PartialCreditRule;
}

export interface QuestionForGrading {
    id: string;
    type: QuestionType;
    options: QuestionOptions;
    score: number;
}

/** Chuẩn hoá câu trả lời ngắn để so sánh dạng chuỗi */
export function normalizeShortText(s: string, rule: ShortAnswerRule): string {
    let t = (s || '').normalize('NFC').replace(/[\u2212\u2013\u2014]/g, '-').replace(/\u00a0/g, ' ').trim();
    t = t.replace(/\s+/g, ' ');
    if (rule.ignoreSpaces) t = t.replace(/\s/g, '');
    if (rule.decimalCommaEquivalent) t = t.replace(/(\d),(\d)/g, '$1.$2');
    if (!rule.caseSensitive) t = t.toLowerCase();
    return t.replace(/\.$/, '');
}

/** Đọc giá trị số: 2,5 | 2.5 | -0,5 | 1/2 | -3/4 | 1e3. Trả null nếu không phải số. */
export function parseNumber(s: string, decimalComma: boolean): number | null {
    let t = (s || '').normalize('NFC').replace(/[\u2212\u2013\u2014]/g, '-').replace(/\s/g, '');
    if (!t) return null;
    if (decimalComma) t = t.replace(/,/g, '.');
    const frac = t.match(/^([+-]?\d+(?:\.\d+)?)\/([+-]?\d+(?:\.\d+)?)$/);
    if (frac) {
        const d = Number(frac[2]);
        return d === 0 ? null : Number(frac[1]) / d;
    }
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(t)) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
}

export function shortAnswerMatches(given: string, correct: string[], rule: ShortAnswerRule): boolean {
    if (!given.trim()) return false;
    const g = normalizeShortText(given, rule);
    for (const c of correct) {
        if (!c.trim()) continue;
        if (normalizeShortText(c, rule) === g) return true;
        if (rule.numeric) {
            const a = parseNumber(given, rule.decimalCommaEquivalent);
            const b = parseNumber(c, rule.decimalCommaEquivalent);
            if (a !== null && b !== null && Math.abs(a - b) <= rule.tolerance + 1e-12) return true;
        }
    }
    return false;
}

function partial(score: number, correctItems: number, total: number, rule: PartialCreditRule): number {
    if (total <= 0) return 0;
    if (correctItems >= total) return score;
    switch (rule.mode) {
        case 'none':
            return 0;
        case 'proportional':
            return (score * correctItems) / total;
        case 'tiers':
            return rule.tiers[correctItems] ?? 0;
    }
}

export function gradeQuestion(q: QuestionForGrading, key: KeyForGrading, answer: AnswerValue | null): { outcome: QuestionOutcome; earned: number } {
    if (isBlankAnswer(q.type, answer)) return { outcome: 'blank', earned: 0 };
    const a = answer as AnswerValue;
    const k = key.correctAnswer;
    let earned = 0;
    switch (q.type) {
        case 'single_choice':
            earned = 'choice' in a && 'choice' in k && a.choice === k.choice ? q.score : 0;
            break;
        case 'true_false': {
            if (!('values' in a) || !('values' in k)) break;
            const keys = q.options.kind === 'true_false' ? q.options.statements.map((s) => s.key) : Object.keys(k.values);
            const right = keys.filter((s) => s in a.values && a.values[s] === k.values[s]).length;
            earned = partial(q.score, right, itemCount(q.options), key.partialCreditRule);
            break;
        }
        case 'matching': {
            if (!('pairs' in a) || !('pairs' in k)) break;
            const keys = q.options.kind === 'matching' ? q.options.left.map((s) => s.key) : Object.keys(k.pairs);
            const right = keys.filter((s) => a.pairs[s] !== undefined && a.pairs[s] === k.pairs[s]).length;
            earned = partial(q.score, right, itemCount(q.options), key.partialCreditRule);
            break;
        }
        case 'short_answer': {
            if (!('text' in a) || !('text' in k)) break;
            const rule = key.gradingRule.shortAnswer ?? DEFAULT_SHORT_RULE;
            earned = shortAnswerMatches(a.text, [k.text, ...key.acceptedAnswers], rule) ? q.score : 0;
            break;
        }
    }
    earned = Math.max(0, Math.min(q.score, Math.round(earned * 1e6) / 1e6));
    const outcome: QuestionOutcome = earned >= q.score - 1e-9 ? 'correct' : earned > 0 ? 'partial' : 'incorrect';
    return { outcome, earned };
}

export interface GradeSummary {
    totalScore: number;
    maxScore: number;
    correctCount: number;
    incorrectCount: number;
    partialCount: number;
    blankCount: number;
    details: { questionId: string; outcome: QuestionOutcome; earned: number; max: number }[];
}

export function gradeAll(
    questions: QuestionForGrading[],
    keys: Record<string, KeyForGrading>,
    answers: Record<string, AnswerValue | null>,
    rounding: RoundingRule
): GradeSummary {
    const details = questions.map((q) => {
        const key = keys[q.id];
        if (!key) throw new Error(`Thiếu đáp án chuẩn cho câu ${q.id} trong phiên bản đề`);
        const r = gradeQuestion(q, key, answers[q.id] ?? null);
        return { questionId: q.id, outcome: r.outcome, earned: r.earned, max: q.score };
    });
    const count = (o: QuestionOutcome) => details.filter((d) => d.outcome === o).length;
    return {
        totalScore: roundScore(sumScores(details.map((d) => d.earned)), rounding.decimals, rounding.mode),
        maxScore: sumScores(questions.map((q) => q.score)),
        correctCount: count('correct'),
        incorrectCount: count('incorrect'),
        partialCount: count('partial'),
        blankCount: count('blank'),
        details
    };
}
