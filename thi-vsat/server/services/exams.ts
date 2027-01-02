// ExamService: đề thi, câu hỏi, đáp án chuẩn, xác nhận, xuất bản theo phiên bản, ngân hàng đề.
import type { Db } from '../db/index.ts';
import type {
    AdminAnswerKey,
    AdminExam,
    AdminExamListItem,
    AdminQuestion,
    AnswerValue,
    ExamListItem,
    ExamSettings,
    ExamStatus,
    ExamVersionInfo,
    GradingRule,
    Issue,
    PartialCreditRule,
    PublicExamInfo,
    PublicQuestion,
    QuestionOptions,
    QuestionType,
    SourcePage,
    User
} from '../../shared/types.ts';
import { DEFAULT_EXAM_SETTINGS } from '../../shared/types.ts';
import { collectMediaIds } from '../../shared/content.ts';
import { badRequest, conflict, newId, notFound, parseJson, sumScores } from '../lib/util.ts';
import {
    emptyOptions,
    isQuestionType,
    liveIssues,
    normalizeAnswer,
    normalizeGradingRule,
    normalizeOptions,
    normalizePartialRule
} from './question-model.ts';
import { audit } from './audit.ts';

// ---------- Ánh xạ dòng dữ liệu ----------
interface ExamRow {
    id: string;
    title: string;
    subject: string;
    exam_code: string;
    description: string;
    duration_seconds: number;
    status: ExamStatus;
    settings_json: string;
    current_version_id: string | null;
    has_unpublished_changes: number;
    created_at: number;
    updated_at: number;
    published_at: number | null;
}
interface QuestionRow {
    id: string;
    exam_id: string;
    question_number: number;
    label: string;
    section: string;
    question_type: QuestionType;
    content: string;
    options_json: string;
    score: number | null;
    topic: string;
    explanation: string;
    display_order: number;
    parse_notes_json: string;
    updated_at: number;
}
interface KeyRow {
    question_id: string;
    correct_answer_json: string | null;
    grading_rule_json: string;
    accepted_answers_json: string;
    partial_credit_rule_json: string;
    source: AdminAnswerKey['source'];
    verified_by: string | null;
    verified_at: number | null;
    verifier_name?: string | null;
}

export function normalizeSettings(raw: unknown, base: ExamSettings = DEFAULT_EXAM_SETTINGS): ExamSettings {
    const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const b = (k: keyof ExamSettings) => (typeof o[k] === 'boolean' ? (o[k] as boolean) : (base[k] as boolean));
    const r = (o.rounding && typeof o.rounding === 'object' ? o.rounding : base.rounding) as Record<string, unknown>;
    const decimals = Number(r.decimals);
    const mode = ['half_up', 'floor', 'ceil', 'none'].includes(r.mode as string) ? (r.mode as ExamSettings['rounding']['mode']) : base.rounding.mode;
    const maxAttempts = Number(o.maxAttempts ?? base.maxAttempts);
    return {
        instructions: typeof o.instructions === 'string' ? o.instructions.slice(0, 20000) : base.instructions,
        allowReviewAnswers: b('allowReviewAnswers'),
        allowViewCorrect: b('allowViewCorrect'),
        allowViewExplanation: b('allowViewExplanation'),
        allowRetake: b('allowRetake'),
        maxAttempts: Number.isInteger(maxAttempts) && maxAttempts >= 0 && maxAttempts <= 1000 ? maxAttempts : base.maxAttempts,
        rounding: { decimals: Number.isInteger(decimals) && decimals >= 0 && decimals <= 4 ? decimals : base.rounding.decimals, mode }
    };
}

function rowToKey(k: KeyRow | undefined): AdminAnswerKey {
    if (!k)
        return {
            correctAnswer: null,
            acceptedAnswers: [],
            gradingRule: {},
            partialCreditRule: { mode: 'none' },
            source: null,
            verifiedBy: null,
            verifiedByName: null,
            verifiedAt: null
        };
    return {
        correctAnswer: parseJson<AnswerValue | null>(k.correct_answer_json, null),
        acceptedAnswers: parseJson<string[]>(k.accepted_answers_json, []),
        gradingRule: parseJson<GradingRule>(k.grading_rule_json, {}),
        partialCreditRule: parseJson<PartialCreditRule>(k.partial_credit_rule_json, { mode: 'none' }),
        source: k.source,
        verifiedBy: k.verified_by,
        verifiedByName: k.verifier_name ?? null,
        verifiedAt: k.verified_at
    };
}

const LIVE_ISSUE_CODES = new Set<string>(['missing_content', 'missing_options', 'missing_score', 'missing_answer', 'unsupported_media', 'answer_invalid']);

function rowToQuestion(r: QuestionRow, k: KeyRow | undefined): AdminQuestion {
    const options = parseJson<QuestionOptions>(r.options_json, emptyOptions(r.question_type));
    const answerKey = rowToKey(k);
    const parseNotes = parseJson<Issue[]>(r.parse_notes_json, []);
    const issues = [
        ...liveIssues({
            type: r.question_type,
            content: r.content,
            options,
            score: r.score,
            correctAnswer: answerKey.correctAnswer,
            partialRule: answerKey.partialCreditRule
        }),
        // cảnh báo lúc nhập đề: bỏ các mục đã được kiểm tra trực tiếp ở trên (để không lặp và tự hết khi đã sửa)
        ...parseNotes.filter((n) => n.severity === 'warning' && !LIVE_ISSUE_CODES.has(n.code))
    ];
    return {
        id: r.id,
        examId: r.exam_id,
        number: r.question_number,
        label: r.label,
        section: r.section,
        type: r.question_type,
        content: r.content,
        options,
        score: r.score,
        topic: r.topic,
        explanation: r.explanation,
        displayOrder: r.display_order,
        parseNotes,
        answerKey,
        issues,
        updatedAt: r.updated_at
    };
}

async function examRow(db: Db, id: string): Promise<ExamRow> {
    const r = await db.get<ExamRow>('SELECT * FROM exams WHERE id = ?', [id]);
    if (!r) throw notFound('Không tìm thấy đề thi.');
    return r;
}

async function loadQuestions(db: Db, examId: string): Promise<AdminQuestion[]> {
    const qs = await db.all<QuestionRow>('SELECT * FROM questions WHERE exam_id = ? ORDER BY display_order, question_number', [examId]);
    const keys = await db.all<KeyRow>(
        `SELECT k.*, u.display_name AS verifier_name FROM answer_keys k
         JOIN questions q ON q.id = k.question_id LEFT JOIN users u ON u.id = k.verified_by WHERE q.exam_id = ?`,
        [examId]
    );
    const byQ = new Map(keys.map((k) => [k.question_id, k]));
    return qs.map((q) => rowToQuestion(q, byQ.get(q.id)));
}

async function touchExam(db: Db, examId: string) {
    await db.run('UPDATE exams SET has_unpublished_changes = 1, updated_at = ? WHERE id = ?', [Date.now(), examId]);
}

export function publishProblems(exam: { title: string; subject: string; duration_seconds: number }, questions: AdminQuestion[]): string[] {
    const p: string[] = [];
    if (!exam.title.trim()) p.push('Đề chưa có tên.');
    if (!exam.subject.trim()) p.push('Đề chưa có môn thi.');
    if (!(exam.duration_seconds >= 60)) p.push('Thời gian làm bài phải từ 1 phút trở lên.');
    if (questions.length === 0) p.push('Đề chưa có câu hỏi nào.');
    questions.forEach((q, i) => {
        const errors = q.issues.filter((x) => x.severity === 'error');
        for (const e of errors) p.push(`Câu ${i + 1}: ${e.message}`);
        if (!errors.length && !q.answerKey.verifiedAt) p.push(`Câu ${i + 1}: đáp án chưa được xác nhận.`);
    });
    return p;
}

// ---------- Đề thi ----------
export async function createExam(
    db: Db,
    actor: User,
    input: { title?: string; subject?: string; examCode?: string; description?: string; durationSeconds?: number; settings?: unknown; sourceImportId?: string },
    ip?: string
): Promise<string> {
    const id = newId();
    const now = Date.now();
    const duration = Number(input.durationSeconds);
    await db.run(
        `INSERT INTO exams (id, title, subject, exam_code, description, duration_seconds, status, settings_json, source_import_id, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?)`,
        [
            id,
            (input.title || 'Đề thi mới').slice(0, 300),
            (input.subject ?? 'Toán').slice(0, 100),
            (input.examCode || '').slice(0, 50),
            (input.description || '').slice(0, 5000),
            input.durationSeconds === undefined ? 90 * 60 : Number.isFinite(duration) && duration >= 0 ? Math.round(duration) : 0,
            JSON.stringify(normalizeSettings(input.settings)),
            input.sourceImportId ?? null,
            actor.id,
            now,
            now
        ]
    );
    await audit(db, actor, 'exam.create', { type: 'exam', id }, { title: input.title }, ip);
    return id;
}

export async function listAdminExams(db: Db, f: { q?: string; status?: string; subject?: string }): Promise<AdminExamListItem[]> {
    const where: string[] = [];
    const params: string[] = [];
    if (f.status && ['draft', 'published', 'hidden', 'archived'].includes(f.status)) {
        where.push('e.status = ?');
        params.push(f.status);
    }
    if (f.subject) {
        where.push('LOWER(e.subject) = LOWER(?)');
        params.push(f.subject);
    }
    if (f.q) {
        where.push('(LOWER(e.title) LIKE ? OR LOWER(e.exam_code) LIKE ?)');
        const like = `%${f.q.toLowerCase()}%`;
        params.push(like, like);
    }
    const rows = await db.all<ExamRow & { qcount: number; total: number | null; attempts: number; version_no: number | null }>(
        `SELECT e.*,
            (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS qcount,
            (SELECT SUM(score) FROM questions q WHERE q.exam_id = e.id) AS total,
            (SELECT COUNT(*) FROM attempts a WHERE a.exam_id = e.id) AS attempts,
            (SELECT version_no FROM exam_versions v WHERE v.id = e.current_version_id) AS version_no
         FROM exams e ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
         ORDER BY e.updated_at DESC`,
        params
    );
    return rows.map((r) => ({
        id: r.id,
        title: r.title,
        subject: r.subject,
        examCode: r.exam_code,
        durationSeconds: r.duration_seconds,
        totalQuestions: Number(r.qcount),
        totalScore: Math.round(Number(r.total ?? 0) * 1e6) / 1e6,
        status: r.status,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        publishedAt: r.published_at,
        currentVersionNo: r.version_no === null ? null : Number(r.version_no),
        hasUnpublishedChanges: !!r.has_unpublished_changes,
        attemptCount: Number(r.attempts)
    }));
}

export async function getAdminExam(db: Db, id: string): Promise<AdminExam> {
    const e = await examRow(db, id);
    const questions = await loadQuestions(db, id);
    const versions = await db.all<{ id: string; version_no: number; created_at: number; name: string | null; questions_json: string; attempts: number }>(
        `SELECT v.id, v.version_no, v.created_at, v.questions_json, u.display_name AS name,
            (SELECT COUNT(*) FROM attempts a WHERE a.exam_version_id = v.id) AS attempts
         FROM exam_versions v LEFT JOIN users u ON u.id = v.created_by WHERE v.exam_id = ? ORDER BY v.version_no DESC`,
        [id]
    );
    const pages = await db.all<{ id: string; page: number; width: number; height: number; original_name: string | null }>(
        `SELECT m.id, m.page, m.width, m.height, u.original_name FROM media m LEFT JOIN uploads u ON u.id = m.upload_id
         WHERE m.exam_id = ? AND m.kind = 'source_page' ORDER BY m.created_at, m.page`,
        [id]
    );
    const attemptCount = Number((await db.get<{ c: number }>('SELECT COUNT(*) AS c FROM attempts WHERE exam_id = ?', [id]))?.c ?? 0);
    const problems = publishProblems(e, questions);
    const current = versions.find((v) => v.id === e.current_version_id);
    return {
        id: e.id,
        title: e.title,
        subject: e.subject,
        examCode: e.exam_code,
        description: e.description,
        durationSeconds: e.duration_seconds,
        totalQuestions: questions.length,
        totalScore: sumScores(questions.map((q) => q.score ?? 0)),
        status: e.status,
        createdAt: e.created_at,
        updatedAt: e.updated_at,
        publishedAt: e.published_at,
        currentVersionNo: current ? current.version_no : null,
        hasUnpublishedChanges: !!e.has_unpublished_changes,
        attemptCount,
        settings: normalizeSettings(parseJson(e.settings_json, {})),
        questions,
        versions: versions.map(
            (v): ExamVersionInfo => {
                const qs = parseJson<PublicQuestion[]>(v.questions_json, []);
                return {
                    id: v.id,
                    versionNo: v.version_no,
                    createdAt: v.created_at,
                    createdByName: v.name,
                    questionCount: qs.length,
                    totalScore: sumScores(qs.map((q) => q.score)),
                    attemptCount: Number(v.attempts)
                };
            }
        ),
        sourcePages: pages.map(
            (p): SourcePage => ({ mediaId: p.id, page: p.page, width: p.width, height: p.height, uploadName: p.original_name ?? '' })
        ),
        publishCheck: { ok: problems.length === 0, problems }
    };
}

export async function updateExam(
    db: Db,
    actor: User,
    id: string,
    patch: { title?: unknown; subject?: unknown; examCode?: unknown; description?: unknown; durationSeconds?: unknown; settings?: unknown },
    ip?: string
) {
    const e = await examRow(db, id);
    if (e.status === 'archived') throw conflict('ARCHIVED', 'Đề đã lưu trữ. Khôi phục đề trước khi chỉnh sửa.');
    const title = typeof patch.title === 'string' ? patch.title.trim().slice(0, 300) : e.title;
    if (!title) throw badRequest('Tên đề không được để trống.');
    let duration = e.duration_seconds;
    if (patch.durationSeconds !== undefined) {
        duration = Number(patch.durationSeconds);
        if (!Number.isInteger(duration) || duration < 60 || duration > 24 * 3600) throw badRequest('Thời gian làm bài từ 1 phút đến 24 giờ.');
    }
    const settings = patch.settings !== undefined ? normalizeSettings(patch.settings, normalizeSettings(parseJson(e.settings_json, {}))) : null;
    await db.run(
        `UPDATE exams SET title = ?, subject = ?, exam_code = ?, description = ?, duration_seconds = ?, settings_json = ?,
         has_unpublished_changes = 1, updated_at = ? WHERE id = ?`,
        [
            title,
            typeof patch.subject === 'string' ? patch.subject.trim().slice(0, 100) : e.subject,
            typeof patch.examCode === 'string' ? patch.examCode.trim().slice(0, 50) : e.exam_code,
            typeof patch.description === 'string' ? patch.description.slice(0, 5000) : e.description,
            duration,
            settings ? JSON.stringify(settings) : e.settings_json,
            Date.now(),
            id
        ]
    );
    await audit(db, actor, 'exam.update', { type: 'exam', id }, { fields: Object.keys(patch) }, ip);
}

// ---------- Câu hỏi ----------
export interface QuestionInput {
    number?: number;
    label?: string;
    section?: string;
    type?: QuestionType;
    content?: string;
    options?: unknown;
    score?: number | null;
    topic?: string;
    explanation?: string;
    parseNotes?: Issue[];
}

export interface AnswerKeyInput {
    correctAnswer?: unknown;
    acceptedAnswers?: unknown;
    gradingRule?: unknown;
    partialCreditRule?: unknown;
    source?: AdminAnswerKey['source'];
}

function normScore(v: unknown): number | null {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 1000) throw badRequest('Điểm câu hỏi không hợp lệ.');
    return Math.round(n * 1e4) / 1e4;
}

/** Thêm câu hỏi (dùng cả khi nhập file). Trả về id. Không kiểm tra quyền: gọi từ route đã kiểm tra. */
export async function insertQuestion(db: Db, examId: string, input: QuestionInput, key: AnswerKeyInput | null, order?: number): Promise<string> {
    const type: QuestionType = isQuestionType(input.type) ? input.type : 'single_choice';
    const options = input.options ? normalizeOptions(type, input.options) : emptyOptions(type);
    const id = newId();
    const now = Date.now();
    let displayOrder = order;
    if (displayOrder === undefined) {
        const m = await db.get<{ m: number | null }>('SELECT MAX(display_order) AS m FROM questions WHERE exam_id = ?', [examId]);
        displayOrder = (m?.m ?? -1) + 1;
    }
    const number = Number.isInteger(input.number) ? (input.number as number) : displayOrder + 1;
    await db.run(
        `INSERT INTO questions (id, exam_id, question_number, label, section, question_type, content, options_json, score, topic, explanation,
            display_order, parse_notes_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            id,
            examId,
            number,
            (input.label || `Câu ${number}`).slice(0, 50),
            (input.section || '').slice(0, 300),
            type,
            (input.content || '').slice(0, 50000),
            JSON.stringify(options),
            normScore(input.score),
            (input.topic || '').slice(0, 200),
            (input.explanation || '').slice(0, 50000),
            displayOrder,
            JSON.stringify(input.parseNotes || []),
            now,
            now
        ]
    );
    let correct: AnswerValue | null = null;
    if (key?.correctAnswer) {
        try {
            correct = normalizeAnswer(type, options, key.correctAnswer, false);
        } catch {
            correct = null;
        }
    }
    await db.run(
        `INSERT INTO answer_keys (id, question_id, correct_answer_json, grading_rule_json, accepted_answers_json, partial_credit_rule_json, source, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            newId(),
            id,
            correct ? JSON.stringify(correct) : null,
            JSON.stringify(normalizeGradingRule(type, key?.gradingRule)),
            JSON.stringify(cleanAccepted(key?.acceptedAnswers)),
            JSON.stringify(safePartial(key?.partialCreditRule)),
            correct ? (key?.source ?? 'manual') : null,
            now
        ]
    );
    return id;
}

function safePartial(raw: unknown): PartialCreditRule {
    try {
        return normalizePartialRule(raw);
    } catch {
        return { mode: 'none' };
    }
}

function cleanAccepted(raw: unknown): string[] {
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.filter((s): s is string => typeof s === 'string').map((s) => s.trim().slice(0, 200)).filter(Boolean))].slice(0, 30);
}

async function questionRow(db: Db, qid: string): Promise<QuestionRow> {
    const r = await db.get<QuestionRow>('SELECT * FROM questions WHERE id = ?', [qid]);
    if (!r) throw notFound('Không tìm thấy câu hỏi.');
    return r;
}

async function ensureEditable(db: Db, examId: string) {
    const e = await examRow(db, examId);
    if (e.status === 'archived') throw conflict('ARCHIVED', 'Đề đã lưu trữ. Khôi phục đề trước khi chỉnh sửa.');
}

export async function addQuestion(db: Db, actor: User, examId: string, input: QuestionInput, ip?: string): Promise<string> {
    await ensureEditable(db, examId);
    const id = await insertQuestion(db, examId, input, null);
    await touchExam(db, examId);
    await audit(db, actor, 'question.create', { type: 'question', id }, { examId }, ip);
    return id;
}

export async function updateQuestion(db: Db, actor: User, qid: string, patch: QuestionInput, ip?: string) {
    return db.tx(async (trx) => {
        const q = await questionRow(trx, qid);
        await ensureEditable(trx, q.exam_id);
        const typeChanged = patch.type !== undefined && patch.type !== q.question_type;
        if (patch.type !== undefined && !isQuestionType(patch.type)) throw badRequest('Dạng câu hỏi không hợp lệ.');
        const type = (patch.type ?? q.question_type) as QuestionType;
        let options: QuestionOptions;
        if (patch.options !== undefined) options = normalizeOptions(type, patch.options);
        else if (typeChanged) options = emptyOptions(type);
        else options = parseJson<QuestionOptions>(q.options_json, emptyOptions(type));
        const optionsChanged = typeChanged || (patch.options !== undefined && JSON.stringify(options) !== q.options_json);
        const score = patch.score !== undefined ? normScore(patch.score) : q.score;
        await trx.run(
            `UPDATE questions SET question_number = ?, label = ?, section = ?, question_type = ?, content = ?, options_json = ?, score = ?,
             topic = ?, explanation = ?, updated_at = ? WHERE id = ?`,
            [
                Number.isInteger(patch.number) ? (patch.number as number) : q.question_number,
                typeof patch.label === 'string' ? patch.label.slice(0, 50) : q.label,
                typeof patch.section === 'string' ? patch.section.slice(0, 300) : q.section,
                type,
                typeof patch.content === 'string' ? patch.content.slice(0, 50000) : q.content,
                JSON.stringify(options),
                score,
                typeof patch.topic === 'string' ? patch.topic.slice(0, 200) : q.topic,
                typeof patch.explanation === 'string' ? patch.explanation.slice(0, 50000) : q.explanation,
                Date.now(),
                qid
            ]
        );
        if (typeChanged) {
            await trx.run(
                `UPDATE answer_keys SET correct_answer_json = NULL, grading_rule_json = ?, accepted_answers_json = '[]', partial_credit_rule_json = ?,
                 source = NULL, verified_by = NULL, verified_at = NULL, updated_at = ? WHERE question_id = ?`,
                [JSON.stringify(normalizeGradingRule(type, {})), JSON.stringify({ mode: 'none' }), Date.now(), qid]
            );
        } else if (optionsChanged || (patch.score !== undefined && score !== q.score)) {
            // thay đổi phương án hoặc điểm có thể làm đáp án/thang điểm từng phần sai: yêu cầu xác nhận lại
            await trx.run('UPDATE answer_keys SET verified_by = NULL, verified_at = NULL, updated_at = ? WHERE question_id = ?', [Date.now(), qid]);
        }
        await touchExam(trx, q.exam_id);
        await audit(trx, actor, 'question.update', { type: 'question', id: qid }, { fields: Object.keys(patch), examId: q.exam_id }, ip);
    });
}

export async function setAnswerKey(db: Db, actor: User, qid: string, input: AnswerKeyInput, ip?: string) {
    return db.tx(async (trx) => {
        const q = await questionRow(trx, qid);
        await ensureEditable(trx, q.exam_id);
        const options = parseJson<QuestionOptions>(q.options_json, emptyOptions(q.question_type));
        const correct = input.correctAnswer === null || input.correctAnswer === undefined ? null : normalizeAnswer(q.question_type, options, input.correctAnswer, false);
        const partialRule = normalizePartialRule(input.partialCreditRule);
        await trx.run(
            `UPDATE answer_keys SET correct_answer_json = ?, grading_rule_json = ?, accepted_answers_json = ?, partial_credit_rule_json = ?,
             source = ?, verified_by = NULL, verified_at = NULL, updated_at = ? WHERE question_id = ?`,
            [
                correct ? JSON.stringify(correct) : null,
                JSON.stringify(normalizeGradingRule(q.question_type, input.gradingRule)),
                JSON.stringify(cleanAccepted(input.acceptedAnswers)),
                JSON.stringify(partialRule),
                correct ? 'manual' : null,
                Date.now(),
                qid
            ]
        );
        await touchExam(trx, q.exam_id);
        await audit(trx, actor, 'answer_key.update', { type: 'question', id: qid }, { examId: q.exam_id }, ip);
    });
}

async function verifyOne(trx: Db, actor: User, qid: string): Promise<{ ok: boolean; problems: Issue[] }> {
    const q = await questionRow(trx, qid);
    const k = await trx.get<KeyRow>('SELECT * FROM answer_keys WHERE question_id = ?', [qid]);
    const aq = rowToQuestion(q, k);
    const errors = aq.issues.filter((i) => i.severity === 'error');
    if (errors.length) return { ok: false, problems: errors };
    await trx.run('UPDATE answer_keys SET verified_by = ?, verified_at = ?, updated_at = ? WHERE question_id = ?', [actor.id, Date.now(), Date.now(), qid]);
    return { ok: true, problems: [] };
}

export async function verifyQuestion(db: Db, actor: User, qid: string, ip?: string) {
    return db.tx(async (trx) => {
        const q = await questionRow(trx, qid);
        await ensureEditable(trx, q.exam_id);
        const r = await verifyOne(trx, actor, qid);
        if (!r.ok) throw badRequest('Chưa thể xác nhận: ' + r.problems.map((p) => p.message).join(' '), r.problems);
        await touchExam(trx, q.exam_id);
        await audit(trx, actor, 'answer_key.verify', { type: 'question', id: qid }, { examId: q.exam_id }, ip);
    });
}

export async function unverifyQuestion(db: Db, actor: User, qid: string, ip?: string) {
    const q = await questionRow(db, qid);
    await db.run('UPDATE answer_keys SET verified_by = NULL, verified_at = NULL, updated_at = ? WHERE question_id = ?', [Date.now(), qid]);
    await touchExam(db, q.exam_id);
    await audit(db, actor, 'answer_key.unverify', { type: 'question', id: qid }, { examId: q.exam_id }, ip);
}

/** Xác nhận các câu chưa xác nhận và không còn lỗi chặn. Câu có cảnh báo chỉ xác nhận khi includeWarnings. */
export async function verifyAll(db: Db, actor: User, examId: string, includeWarnings: boolean, ip?: string) {
    return db.tx(async (trx) => {
        await ensureEditable(trx, examId);
        const qs = await loadQuestions(trx, examId);
        let verified = 0;
        let skipped = 0;
        for (const q of qs) {
            if (q.answerKey.verifiedAt) continue;
            const hasErr = q.issues.some((i) => i.severity === 'error');
            const hasWarn = q.issues.some((i) => i.severity === 'warning');
            if (hasErr || (hasWarn && !includeWarnings)) {
                skipped++;
                continue;
            }
            if ((await verifyOne(trx, actor, q.id)).ok) verified++;
            else skipped++;
        }
        await touchExam(trx, examId);
        await audit(trx, actor, 'answer_key.verify_all', { type: 'exam', id: examId }, { verified, skipped, includeWarnings }, ip);
        return { verified, skipped };
    });
}

export async function deleteQuestion(db: Db, actor: User, qid: string, ip?: string) {
    const q = await questionRow(db, qid);
    await ensureEditable(db, q.exam_id);
    await db.run('DELETE FROM questions WHERE id = ?', [qid]);
    await touchExam(db, q.exam_id);
    await audit(db, actor, 'question.delete', { type: 'question', id: qid }, { examId: q.exam_id, number: q.question_number }, ip);
}

export async function reorderQuestions(db: Db, actor: User, examId: string, order: string[], ip?: string) {
    return db.tx(async (trx) => {
        await ensureEditable(trx, examId);
        const ids = (await trx.all<{ id: string }>('SELECT id FROM questions WHERE exam_id = ?', [examId])).map((r) => r.id);
        if (order.length !== ids.length || !order.every((id) => ids.includes(id)) || new Set(order).size !== order.length)
            throw badRequest('Danh sách sắp xếp không khớp các câu hỏi của đề.');
        for (let i = 0; i < order.length; i++) await trx.run('UPDATE questions SET display_order = ? WHERE id = ?', [i, order[i]]);
        await touchExam(trx, examId);
        await audit(trx, actor, 'question.reorder', { type: 'exam', id: examId }, {}, ip);
    });
}

export async function bulkSetScore(db: Db, actor: User, examId: string, questionIds: string[], score: number, ip?: string) {
    const s = normScore(score);
    if (s === null || s <= 0) throw badRequest('Điểm phải lớn hơn 0.');
    return db.tx(async (trx) => {
        await ensureEditable(trx, examId);
        let n = 0;
        for (const id of questionIds) {
            const q = await trx.get<QuestionRow>('SELECT * FROM questions WHERE id = ? AND exam_id = ?', [id, examId]);
            if (!q) continue;
            if (q.score !== s) {
                await trx.run('UPDATE questions SET score = ?, updated_at = ? WHERE id = ?', [s, Date.now(), id]);
                await trx.run('UPDATE answer_keys SET verified_by = NULL, verified_at = NULL WHERE question_id = ?', [id]);
            }
            n++;
        }
        await touchExam(trx, examId);
        await audit(trx, actor, 'question.bulk_score', { type: 'exam', id: examId }, { count: n, score: s }, ip);
        return n;
    });
}

// ---------- Xuất bản & phiên bản ----------
export interface VersionKey {
    correctAnswer: AnswerValue;
    acceptedAnswers: string[];
    gradingRule: GradingRule;
    partialCreditRule: PartialCreditRule;
    explanation: string;
}

export interface VersionMeta {
    title: string;
    subject: string;
    examCode: string;
    description: string;
    durationSeconds: number;
    settings: ExamSettings;
    totalQuestions: number;
    totalScore: number;
}

export async function publishExam(db: Db, actor: User, examId: string, ip?: string): Promise<{ versionNo: number }> {
    return db.tx(async (trx) => {
        const e = await examRow(trx, examId);
        if (e.status === 'archived') throw conflict('ARCHIVED', 'Đề đã lưu trữ. Khôi phục đề trước khi xuất bản.');
        const questions = await loadQuestions(trx, examId);
        const problems = publishProblems(e, questions);
        if (problems.length) throw conflict('NOT_READY', 'Đề chưa đủ điều kiện xuất bản.', { problems });

        const settings = normalizeSettings(parseJson(e.settings_json, {}));
        const publicQs: PublicQuestion[] = questions.map((q, i) => ({
            id: q.id,
            number: i + 1,
            label: q.label,
            section: q.section,
            type: q.type,
            content: q.content,
            options: q.options,
            score: q.score as number
        }));
        const keys: Record<string, VersionKey> = {};
        for (const q of questions)
            keys[q.id] = {
                correctAnswer: q.answerKey.correctAnswer as AnswerValue,
                acceptedAnswers: q.answerKey.acceptedAnswers,
                gradingRule: q.answerKey.gradingRule,
                partialCreditRule: q.answerKey.partialCreditRule,
                explanation: q.explanation
            };
        const meta: VersionMeta = {
            title: e.title,
            subject: e.subject,
            examCode: e.exam_code,
            description: e.description,
            durationSeconds: e.duration_seconds,
            settings,
            totalQuestions: publicQs.length,
            totalScore: sumScores(publicQs.map((q) => q.score))
        };
        const last = await trx.get<{ m: number | null }>('SELECT MAX(version_no) AS m FROM exam_versions WHERE exam_id = ?', [examId]);
        const versionNo = (last?.m ?? 0) + 1;
        const versionId = newId();
        const now = Date.now();
        await trx.run('INSERT INTO exam_versions (id, exam_id, version_no, meta_json, questions_json, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
            versionId,
            examId,
            versionNo,
            JSON.stringify(meta),
            JSON.stringify(publicQs),
            actor.id,
            now
        ]);
        await trx.run('INSERT INTO exam_version_keys (version_id, keys_json) VALUES (?, ?)', [versionId, JSON.stringify(keys)]);
        const publicMedia = new Set<string>();
        const explMedia = new Set<string>();
        for (const q of questions) {
            const texts = [q.content, ...optionTexts(q.options)];
            texts.forEach((t) => collectMediaIds(t).forEach((m) => publicMedia.add(m)));
            collectMediaIds(q.explanation).forEach((m) => explMedia.add(m));
        }
        for (const m of publicMedia) await trx.run("INSERT INTO version_media (version_id, media_id, scope) VALUES (?, ?, 'public')", [versionId, m]);
        for (const m of explMedia) await trx.run("INSERT INTO version_media (version_id, media_id, scope) VALUES (?, ?, 'explanation')", [versionId, m]);
        await trx.run(
            "UPDATE exams SET status = 'published', current_version_id = ?, has_unpublished_changes = 0, published_at = ?, updated_at = ? WHERE id = ?",
            [versionId, now, now, examId]
        );
        await audit(trx, actor, 'exam.publish', { type: 'exam', id: examId }, { versionNo, questions: publicQs.length }, ip);
        return { versionNo };
    });
}

export function optionTexts(o: QuestionOptions): string[] {
    switch (o.kind) {
        case 'single_choice':
            return o.choices.map((c) => c.content);
        case 'true_false':
            return o.statements.map((c) => c.content);
        case 'matching':
            return [...o.left, ...o.right].map((c) => c.content);
        default:
            return [];
    }
}

export async function setExamStatus(db: Db, actor: User, examId: string, action: 'hide' | 'archive' | 'restore' | 'unhide', ip?: string) {
    const e = await examRow(db, examId);
    let next: ExamStatus;
    if (action === 'hide') {
        if (e.status !== 'published') throw conflict('INVALID_STATE', 'Chỉ ẩn được đề đang xuất bản.');
        next = 'hidden';
    } else if (action === 'unhide') {
        if (e.status !== 'hidden' || !e.current_version_id) throw conflict('INVALID_STATE', 'Đề không ở trạng thái ẩn.');
        next = 'published';
    } else if (action === 'archive') next = 'archived';
    else {
        if (e.status !== 'archived') throw conflict('INVALID_STATE', 'Chỉ khôi phục được đề đã lưu trữ.');
        next = e.current_version_id ? 'hidden' : 'draft';
    }
    await db.run('UPDATE exams SET status = ?, updated_at = ? WHERE id = ?', [next, Date.now(), examId]);
    await audit(db, actor, `exam.${action}`, { type: 'exam', id: examId }, { from: e.status, to: next }, ip);
    return next;
}

export async function duplicateExam(db: Db, actor: User, examId: string, ip?: string): Promise<string> {
    return db.tx(async (trx) => {
        const e = await examRow(trx, examId);
        const questions = await loadQuestions(trx, examId);
        const newExamId = await createExam(
            trx,
            actor,
            {
                title: `${e.title} (bản sao)`,
                subject: e.subject,
                examCode: e.exam_code,
                description: e.description,
                durationSeconds: e.duration_seconds,
                settings: parseJson(e.settings_json, {})
            },
            ip
        );
        // chép ảnh sang đề mới để hai đề độc lập
        const mediaMap = new Map<string, string>();
        const remap = (text: string) => {
            for (const id of collectMediaIds(text)) if (!mediaMap.has(id)) mediaMap.set(id, newId());
            return text.replace(/\(media:([A-Za-z0-9_-]{6,64})\)/g, (m, id: string) => (mediaMap.has(id) ? `(media:${mediaMap.get(id)})` : m));
        };
        for (const q of questions) {
            const options = JSON.parse(JSON.stringify(q.options)) as QuestionOptions;
            if (options.kind === 'single_choice') options.choices.forEach((c) => (c.content = remap(c.content)));
            if (options.kind === 'true_false') options.statements.forEach((c) => (c.content = remap(c.content)));
            if (options.kind === 'matching') [...options.left, ...options.right].forEach((c) => (c.content = remap(c.content)));
            await insertQuestion(
                trx,
                newExamId,
                {
                    number: q.number,
                    label: q.label,
                    section: q.section,
                    type: q.type,
                    content: remap(q.content),
                    options,
                    score: q.score,
                    topic: q.topic,
                    explanation: remap(q.explanation),
                    parseNotes: q.parseNotes
                },
                {
                    correctAnswer: q.answerKey.correctAnswer,
                    acceptedAnswers: q.answerKey.acceptedAnswers,
                    gradingRule: q.answerKey.gradingRule,
                    partialCreditRule: q.answerKey.partialCreditRule,
                    source: q.answerKey.source ?? 'manual'
                },
                q.displayOrder
            );
        }
        for (const [oldId, nid] of mediaMap) {
            await trx.run(
                `INSERT INTO media (id, exam_id, kind, mime, data, size, width, height, sha256, upload_id, page, created_by, created_at)
                 SELECT ?, ?, kind, mime, data, size, width, height, sha256, upload_id, page, ?, ? FROM media WHERE id = ?`,
                [nid, newExamId, actor.id, Date.now(), oldId]
            );
        }
        await audit(trx, actor, 'exam.duplicate', { type: 'exam', id: newExamId }, { from: examId }, ip);
        return newExamId;
    });
}

export async function deleteExam(db: Db, actor: User, examId: string, ip?: string) {
    return db.tx(async (trx) => {
        const e = await examRow(trx, examId);
        const n = Number((await trx.get<{ c: number }>('SELECT COUNT(*) AS c FROM attempts WHERE exam_id = ?', [examId]))?.c ?? 0);
        if (n > 0) throw conflict('HAS_ATTEMPTS', `Đề đã có ${n} lượt thi nên không thể xoá (để giữ kết quả cũ). Hãy lưu trữ đề.`);
        await trx.run('DELETE FROM exams WHERE id = ?', [examId]);
        await trx.run('DELETE FROM media WHERE exam_id = ? AND id NOT IN (SELECT media_id FROM version_media)', [examId]);
        await audit(trx, actor, 'exam.delete', { type: 'exam', id: examId }, { title: e.title }, ip);
    });
}

// ---------- Dành cho thí sinh (chỉ dữ liệu công khai) ----------
interface VersionRow {
    id: string;
    exam_id: string;
    version_no: number;
    meta_json: string;
    questions_json: string;
}

export async function getVersion(db: Db, versionId: string): Promise<{ id: string; examId: string; versionNo: number; meta: VersionMeta; questions: PublicQuestion[] }> {
    const v = await db.get<VersionRow>('SELECT id, exam_id, version_no, meta_json, questions_json FROM exam_versions WHERE id = ?', [versionId]);
    if (!v) throw notFound('Không tìm thấy phiên bản đề.');
    return {
        id: v.id,
        examId: v.exam_id,
        versionNo: v.version_no,
        meta: parseJson<VersionMeta>(v.meta_json, {} as VersionMeta),
        questions: parseJson<PublicQuestion[]>(v.questions_json, [])
    };
}

/** Đáp án chuẩn của một phiên bản: CHỈ dùng nội bộ máy chủ (chấm điểm, xem lại khi được phép) */
export async function getVersionKeys(db: Db, versionId: string): Promise<Record<string, VersionKey>> {
    const r = await db.get<{ keys_json: string }>('SELECT keys_json FROM exam_version_keys WHERE version_id = ?', [versionId]);
    if (!r) throw new Error('Phiên bản đề thiếu đáp án chuẩn');
    return parseJson<Record<string, VersionKey>>(r.keys_json, {});
}

export async function listPublishedExams(db: Db): Promise<ExamListItem[]> {
    const rows = await db.all<{ id: string; created_at: number; published_at: number | null; meta_json: string }>(
        `SELECT e.id, e.created_at, e.published_at, v.meta_json FROM exams e JOIN exam_versions v ON v.id = e.current_version_id
         WHERE e.status = 'published' ORDER BY e.published_at DESC`
    );
    return rows.map((r) => {
        const m = parseJson<VersionMeta>(r.meta_json, {} as VersionMeta);
        return {
            id: r.id,
            title: m.title,
            subject: m.subject,
            examCode: m.examCode,
            description: m.description,
            durationSeconds: m.durationSeconds,
            totalQuestions: m.totalQuestions,
            totalScore: m.totalScore,
            publishedAt: r.published_at,
            createdAt: r.created_at
        };
    });
}

export function sectionsOf(questions: PublicQuestion[]): PublicExamInfo['sections'] {
    const out: PublicExamInfo['sections'] = [];
    for (const q of questions) {
        const last = out[out.length - 1];
        if (last && last.title === q.section) {
            last.count++;
            if (last.type !== q.type) last.type = 'mixed';
        } else out.push({ title: q.section, count: 1, type: q.type });
    }
    return out;
}

export async function getPublishedExamInfo(db: Db, examId: string): Promise<PublicExamInfo & { versionId: string }> {
    const e = await db.get<{ id: string; status: string; current_version_id: string | null; published_at: number | null }>(
        'SELECT id, status, current_version_id, published_at FROM exams WHERE id = ?',
        [examId]
    );
    if (!e || e.status !== 'published' || !e.current_version_id) throw notFound('Đề thi không tồn tại hoặc chưa được xuất bản.');
    const v = await getVersion(db, e.current_version_id);
    const s = v.meta.settings;
    return {
        id: e.id,
        versionId: v.id,
        versionNo: v.versionNo,
        title: v.meta.title,
        subject: v.meta.subject,
        examCode: v.meta.examCode,
        description: v.meta.description,
        durationSeconds: v.meta.durationSeconds,
        totalQuestions: v.meta.totalQuestions,
        totalScore: v.meta.totalScore,
        publishedAt: e.published_at,
        settings: {
            instructions: s.instructions,
            allowReviewAnswers: s.allowReviewAnswers,
            allowViewCorrect: s.allowViewCorrect,
            allowViewExplanation: s.allowViewExplanation,
            allowRetake: s.allowRetake,
            maxAttempts: s.maxAttempts
        },
        sections: sectionsOf(v.questions)
    };
}

/** Bản xem trước cho quản trị: dữ liệu đang soạn, dạng giống màn hình thi (không đáp án) */
export async function getDraftPreview(db: Db, examId: string): Promise<{ exam: AdminExam; questions: PublicQuestion[] }> {
    const exam = await getAdminExam(db, examId);
    return {
        exam,
        questions: exam.questions.map((q, i) => ({
            id: q.id,
            number: i + 1,
            label: q.label,
            section: q.section,
            type: q.type,
            content: q.content,
            options: q.options,
            score: q.score ?? 0
        }))
    };
}
