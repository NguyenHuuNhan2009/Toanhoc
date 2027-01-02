// Đọc file JSON đề thi (định dạng "vsat-cbt/1", xem README) và file JSON chỉ chứa đáp án.
import type { AnswerValue, Issue, QuestionOptions, QuestionType } from '../../shared/types.ts';
import { emptyOptions, isQuestionType, normalizeAnswer, normalizeOptions } from '../services/question-model.ts';
import { interpretAnswer } from './patterns.ts';

export interface JsonQuestion {
    number: number;
    section: string;
    type: QuestionType;
    content: string;
    options: QuestionOptions;
    score: number | null;
    topic: string;
    explanation: string;
    correctAnswer: AnswerValue | null;
    acceptedAnswers: string[];
    gradingRule: unknown;
    partialCreditRule: unknown;
    notes: Issue[];
}

export interface JsonExam {
    meta: { title?: string; subject?: string; examCode?: string; description?: string; durationSeconds?: number; settings?: unknown };
    questions: JsonQuestion[];
    media: Map<string, string>; // khoá trong file -> data URL
    warnings: string[];
}

const s = (v: unknown, max = 50000) => (typeof v === 'string' ? v.slice(0, max) : '');

function toAnswer(type: QuestionType, options: QuestionOptions, raw: unknown): { value: AnswerValue | null; accepted: string[]; error?: string } {
    if (raw === undefined || raw === null || raw === '') return { value: null, accepted: [] };
    try {
        if (typeof raw === 'object' && !Array.isArray(raw)) {
            const o = raw as Record<string, unknown>;
            if ('choice' in o || 'values' in o || 'pairs' in o || 'text' in o) return { value: normalizeAnswer(type, options, o, false), accepted: [] };
            if (type === 'true_false') return { value: normalizeAnswer(type, options, { values: o }, false), accepted: [] };
            if (type === 'matching') return { value: normalizeAnswer(type, options, { pairs: o }, false), accepted: [] };
        }
        if (typeof raw === 'string' || typeof raw === 'number') {
            if (type === 'short_answer') return { value: { text: String(raw) }, accepted: [] };
            const r = interpretAnswer(type, options, String(raw));
            if ('error' in r) return { value: null, accepted: [], error: r.error };
            return { value: r.value, accepted: r.accepted ?? [] };
        }
        if (Array.isArray(raw) && type === 'true_false' && options.kind === 'true_false') {
            const values: Record<string, boolean> = {};
            options.statements.forEach((st, i) => {
                if (typeof raw[i] === 'boolean') values[st.key] = raw[i] as boolean;
            });
            return { value: normalizeAnswer(type, options, { values }, false), accepted: [] };
        }
    } catch (e) {
        return { value: null, accepted: [], error: (e as Error).message };
    }
    return { value: null, accepted: [], error: 'Không đọc được đáp án' };
}

export function parseExamJson(text: string): JsonExam {
    let data: Record<string, unknown>;
    try {
        data = JSON.parse(text);
    } catch (e) {
        throw new Error(`File JSON không hợp lệ: ${(e as Error).message}`);
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.questions)) throw new Error('File JSON cần có mảng "questions" (xem định dạng trong README).');
    const exam = (data.exam && typeof data.exam === 'object' ? data.exam : {}) as Record<string, unknown>;
    const warnings: string[] = [];
    const media = new Map<string, string>();
    if (data.media && typeof data.media === 'object')
        for (const [k, v] of Object.entries(data.media as Record<string, unknown>)) if (typeof v === 'string' && v.startsWith('data:image/')) media.set(k, v);

    const durationSeconds = Number(exam.durationSeconds ?? (exam.durationMinutes !== undefined ? Number(exam.durationMinutes) * 60 : NaN));
    const questions: JsonQuestion[] = (data.questions as unknown[]).slice(0, 500).map((raw, i) => {
        const q = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const notes: Issue[] = [];
        let type: QuestionType = isQuestionType(q.type) ? q.type : 'single_choice';
        if (!isQuestionType(q.type)) notes.push({ code: 'type_guess', severity: 'warning', message: `Thiếu hoặc sai "type" (${String(q.type)}): tạm đặt là trắc nghiệm một đáp án.` });
        let options: QuestionOptions;
        try {
            if (q.options && typeof q.options === 'object') options = normalizeOptions(type, q.options);
            else if (type === 'single_choice') options = normalizeOptions(type, { choices: q.choices });
            else if (type === 'true_false') options = normalizeOptions(type, { statements: q.statements });
            else if (type === 'matching') options = normalizeOptions(type, { left: q.left, right: q.right, leftTitle: q.leftTitle, rightTitle: q.rightTitle });
            else options = normalizeOptions(type, { inputHint: q.inputHint, maxLength: q.maxLength });
        } catch (e) {
            notes.push({ code: 'missing_options', severity: 'warning', message: `Phương án không hợp lệ: ${(e as Error).message}` });
            options = emptyOptions(type);
            type = options.kind;
        }
        const ans = toAnswer(type, options, q.answer ?? q.correctAnswer);
        if (ans.error) notes.push({ code: 'answer_invalid', severity: 'warning', message: `Đáp án trong file: ${ans.error}` });
        const score = q.score === undefined || q.score === null || q.score === '' ? null : Number(q.score);
        return {
            number: Number.isInteger(q.number) ? (q.number as number) : i + 1,
            section: s(q.section, 300),
            type,
            content: s(q.content),
            options,
            score: score !== null && Number.isFinite(score) && score > 0 ? score : null,
            topic: s(q.topic, 200),
            explanation: s(q.explanation),
            correctAnswer: ans.value,
            acceptedAnswers: [
                ...ans.accepted,
                ...(Array.isArray(q.acceptedAnswers) ? (q.acceptedAnswers as unknown[]).filter((x): x is string => typeof x === 'string') : [])
            ],
            gradingRule: q.gradingRule,
            partialCreditRule: q.partialCredit ?? q.partialCreditRule,
            notes
        };
    });
    if ((data.questions as unknown[]).length > 500) warnings.push('File có hơn 500 câu: chỉ nhập 500 câu đầu.');
    return {
        meta: {
            title: s(exam.title, 300) || undefined,
            subject: s(exam.subject, 100) || undefined,
            examCode: s(exam.examCode, 50) || undefined,
            description: s(exam.description, 5000) || undefined,
            durationSeconds: Number.isFinite(durationSeconds) && durationSeconds > 0 ? Math.round(durationSeconds) : undefined,
            settings: exam.settings
        },
        questions,
        media,
        warnings
    };
}

/** File đáp án JSON: {"answers": {"1": "A", "2": "ĐSĐS"}} hoặc [{"number":1,"answer":"A","section":0}] */
export function parseAnswerJson(text: string): { sectionIdx: number | null; number: number; raw: string }[] {
    const data = JSON.parse(text) as Record<string, unknown>;
    const out: { sectionIdx: number | null; number: number; raw: string }[] = [];
    const answers = (data.answers ?? data) as unknown;
    if (Array.isArray(answers)) {
        for (const a of answers) {
            const o = (a ?? {}) as Record<string, unknown>;
            const n = Number(o.number);
            if (Number.isInteger(n) && (typeof o.answer === 'string' || typeof o.answer === 'number'))
                out.push({ sectionIdx: Number.isInteger(o.section) ? (o.section as number) : null, number: n, raw: String(o.answer) });
        }
    } else if (answers && typeof answers === 'object') {
        for (const [k, v] of Object.entries(answers as Record<string, unknown>)) {
            const n = Number(k);
            if (Number.isInteger(n) && (typeof v === 'string' || typeof v === 'number')) out.push({ sectionIdx: null, number: n, raw: String(v) });
        }
    }
    return out;
}
