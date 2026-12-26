// AttemptService + DeadlineService + ResultService.
// - Thời gian: máy chủ lưu started_at và deadline_at; mọi kiểm tra hạn nộp dựa trên đồng hồ máy chủ.
// - Lưu đáp án: mỗi thay đổi kèm số thứ tự (seq) tăng dần theo từng câu; máy chủ bỏ qua bản cũ hơn
//   (an toàn khi gửi lại hàng đợi sau mất mạng, hoặc các yêu cầu tới không đúng thứ tự).
// - Nộp bài: chuyển trạng thái bằng một câu UPDATE có điều kiện trong giao dịch, nên bấm nộp nhiều lần
//   hoặc gửi lại yêu cầu cũng chỉ tạo đúng MỘT kết quả.
import type { Db } from '../db/index.ts';
import type {
    AnswerChange,
    AnswerValue,
    AttemptAnswerState,
    AttemptResult,
    AttemptReview,
    AttemptState,
    MyAttemptItem,
    PublicQuestion,
    QuestionOutcome,
    SaveResponse,
    User
} from '../../shared/types.ts';
import { conflict, forbidden, HttpError, newId, notFound, parseJson, badRequest } from '../lib/util.ts';
import { getPublishedExamInfo, getVersion, getVersionKeys, type VersionMeta } from './exams.ts';
import { gradeAll } from './grading.ts';
import { isBlankAnswer, normalizeAnswer } from './question-model.ts';

interface AttemptRow {
    id: string;
    exam_id: string;
    exam_version_id: string;
    candidate_id: string;
    status: 'in_progress' | 'submitted';
    started_at: number;
    deadline_at: number;
    submitted_at: number | null;
    submit_reason: 'manual' | 'timeout' | null;
    current_index: number;
    score: number | null;
    max_score: number | null;
    grading_status: 'pending' | 'graded';
    focus_lost_count: number;
}

async function attemptRow(db: Db, id: string): Promise<AttemptRow> {
    const r = await db.get<AttemptRow>('SELECT * FROM attempts WHERE id = ?', [id]);
    if (!r) throw notFound('Không tìm thấy lượt thi.');
    return r;
}

function assertOwner(a: AttemptRow, user: User, allowAdmin = true) {
    if (a.candidate_id === user.id) return;
    if (allowAdmin && user.role === 'admin') return;
    // trả 404 thay vì 403: không để lộ mã lượt thi của người khác có tồn tại hay không
    throw notFound('Không tìm thấy lượt thi.');
}

async function event(db: Db, attemptId: string, type: string, at: number, details: Record<string, unknown> = {}) {
    await db.run('INSERT INTO attempt_events (id, attempt_id, type, at, details_json) VALUES (?, ?, ?, ?, ?)', [
        newId(),
        attemptId,
        type,
        at,
        JSON.stringify(details)
    ]);
}

// ---------- Bắt đầu ----------
export async function startAttempt(db: Db, user: User, examId: string, now = Date.now()): Promise<{ attemptId: string; resumed: boolean }> {
    if (user.role !== 'candidate') throw forbidden('Chỉ tài khoản thí sinh mới làm bài thi. Quản trị viên dùng chế độ Xem trước.');
    // lượt đang dở đã hết giờ: chốt trước khi xét lượt mới
    const active = await db.get<AttemptRow>("SELECT * FROM attempts WHERE exam_id = ? AND candidate_id = ? AND status = 'in_progress'", [examId, user.id]);
    if (active && active.deadline_at < now) await finalizeAttempt(db, active.id, 'timeout', now);
    else if (active) return { attemptId: active.id, resumed: true };

    const info = await getPublishedExamInfo(db, examId);
    try {
        return await createAttemptTx(db, user, examId, info, now);
    } catch (err) {
        // hai yêu cầu "Bắt đầu" tới cùng lúc: chỉ mục duy nhất chặn lượt thứ hai -> trả về lượt đã tạo
        const msg = String((err as { code?: string; message?: string })?.code ?? '') + String((err as Error)?.message ?? '');
        if (/23505|UNIQUE/i.test(msg)) {
            const again = await db.get<{ id: string }>("SELECT id FROM attempts WHERE exam_id = ? AND candidate_id = ? AND status = 'in_progress'", [examId, user.id]);
            if (again) return { attemptId: again.id, resumed: true };
        }
        throw err;
    }
}

async function createAttemptTx(
    db: Db,
    user: User,
    examId: string,
    info: Awaited<ReturnType<typeof getPublishedExamInfo>>,
    now: number
): Promise<{ attemptId: string; resumed: boolean }> {
    return db.tx(async (trx) => {
        const again = await trx.get<{ id: string }>("SELECT id FROM attempts WHERE exam_id = ? AND candidate_id = ? AND status = 'in_progress'", [examId, user.id]);
        if (again) return { attemptId: again.id, resumed: true };
        const done = Number(
            (await trx.get<{ c: number }>("SELECT COUNT(*) AS c FROM attempts WHERE exam_id = ? AND candidate_id = ? AND status = 'submitted'", [examId, user.id]))?.c ?? 0
        );
        if (done > 0 && !info.settings.allowRetake) throw conflict('NO_RETAKE', 'Đề này chỉ cho phép làm một lần.');
        if (info.settings.allowRetake && info.settings.maxAttempts > 0 && done >= info.settings.maxAttempts)
            throw conflict('MAX_ATTEMPTS', `Bạn đã dùng hết ${info.settings.maxAttempts} lượt làm đề này.`);
        const id = newId();
        const deadline = now + info.durationSeconds * 1000;
        await trx.run(
            `INSERT INTO attempts (id, exam_id, exam_version_id, candidate_id, status, started_at, deadline_at, current_index, grading_status)
             VALUES (?, ?, ?, ?, 'in_progress', ?, ?, 0, 'pending')`,
            [id, examId, info.versionId, user.id, now, deadline]
        );
        await event(trx, id, 'start', now, { versionNo: info.versionNo, durationSeconds: info.durationSeconds });
        return { attemptId: id, resumed: false };
    });
}

// ---------- Đọc trạng thái ----------
async function answersOf(db: Db, attemptId: string): Promise<Record<string, AttemptAnswerState>> {
    const rows = await db.all<{ question_id: string; answer_json: string | null; flagged: number; seq: number }>(
        'SELECT question_id, answer_json, flagged, seq FROM attempt_answers WHERE attempt_id = ?',
        [attemptId]
    );
    const out: Record<string, AttemptAnswerState> = {};
    for (const r of rows) out[r.question_id] = { answer: parseJson<AnswerValue | null>(r.answer_json, null), flagged: !!r.flagged, seq: Number(r.seq) };
    return out;
}

export async function getAttemptState(db: Db, user: User, attemptId: string, now = Date.now()): Promise<AttemptState> {
    let a = await attemptRow(db, attemptId);
    assertOwner(a, user, false);
    if (a.status === 'in_progress' && a.deadline_at < now) {
        await finalizeAttempt(db, a.id, 'timeout', now);
        a = await attemptRow(db, attemptId);
    }
    const v = await getVersion(db, a.exam_version_id);
    return {
        id: a.id,
        status: a.status,
        exam: {
            id: a.exam_id,
            title: v.meta.title,
            subject: v.meta.subject,
            examCode: v.meta.examCode,
            description: v.meta.description,
            durationSeconds: v.meta.durationSeconds,
            totalQuestions: v.meta.totalQuestions,
            totalScore: v.meta.totalScore,
            versionNo: v.versionNo
        },
        questions: a.status === 'in_progress' ? v.questions : [],
        answers: a.status === 'in_progress' ? await answersOf(db, a.id) : {},
        currentIndex: a.current_index,
        startedAt: a.started_at,
        deadlineAt: a.deadline_at,
        submittedAt: a.submitted_at,
        serverNow: Date.now()
    };
}

// ---------- Lưu đáp án ----------
async function applyChanges(trx: Db, a: AttemptRow, questions: PublicQuestion[], changes: AnswerChange[], now: number) {
    const byId = new Map(questions.map((q) => [q.id, q]));
    const accepted: { questionId: string; seq: number }[] = [];
    for (const c of changes) {
        const q = byId.get(c.questionId);
        if (!q) throw badRequest('Câu hỏi không thuộc đề thi này.');
        if (!Number.isSafeInteger(c.seq) || c.seq < 1 || c.seq > 2_000_000_000) throw badRequest('Số thứ tự thay đổi không hợp lệ.');
        const existing = await trx.get<{ seq: number; answer_json: string | null; flagged: number }>(
            'SELECT seq, answer_json, flagged FROM attempt_answers WHERE attempt_id = ? AND question_id = ?',
            [a.id, q.id]
        );
        if (existing && Number(existing.seq) >= c.seq) {
            accepted.push({ questionId: q.id, seq: c.seq }); // máy chủ đã có bản mới hơn hoặc bằng: xác nhận để máy khách bỏ khỏi hàng đợi
            continue;
        }
        let answerJson = existing ? existing.answer_json : null;
        if (c.answer === null) answerJson = null;
        else if (c.answer !== undefined) {
            const norm = normalizeAnswer(q.type, q.options, c.answer, false);
            answerJson = isBlankAnswer(q.type, norm) ? null : JSON.stringify(norm);
        }
        const flagged = typeof c.flagged === 'boolean' ? c.flagged : existing ? !!existing.flagged : false;
        await trx.run(
            `INSERT INTO attempt_answers (attempt_id, question_id, answer_json, flagged, seq, updated_at) VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT (attempt_id, question_id) DO UPDATE SET answer_json = excluded.answer_json, flagged = excluded.flagged,
             seq = excluded.seq, updated_at = excluded.updated_at`,
            [a.id, q.id, answerJson, flagged, c.seq, now]
        );
        accepted.push({ questionId: q.id, seq: c.seq });
    }
    return accepted;
}

function validateChanges(raw: unknown): AnswerChange[] {
    if (!Array.isArray(raw)) return [];
    if (raw.length > 500) throw badRequest('Quá nhiều thay đổi trong một lần gửi.');
    return raw.map((c) => {
        const o = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
        if (typeof o.questionId !== 'string') throw badRequest('Thiếu mã câu hỏi.');
        return {
            questionId: o.questionId,
            answer: o.answer === null ? null : o.answer === undefined ? undefined : (o.answer as AnswerValue),
            flagged: typeof o.flagged === 'boolean' ? o.flagged : undefined,
            seq: Number(o.seq)
        };
    });
}

export async function saveAnswers(
    db: Db,
    user: User,
    attemptId: string,
    body: { changes?: unknown; currentIndex?: unknown },
    now = Date.now()
): Promise<SaveResponse> {
    const changes = validateChanges(body.changes);
    const pre = await attemptRow(db, attemptId);
    assertOwner(pre, user, false);
    const v = await getVersion(db, pre.exam_version_id);
    const result = await db.tx(async (trx) => {
        const a = await attemptRow(trx, attemptId);
        if (a.status !== 'in_progress') throw conflict('ALREADY_SUBMITTED', 'Bài thi đã được nộp. Không thể thay đổi đáp án.');
        if (now > a.deadline_at) return { expired: true as const, a };
        const accepted = await applyChanges(trx, a, v.questions, changes, now);
        const ci = Number(body.currentIndex);
        if (Number.isInteger(ci) && ci >= 0 && ci < v.questions.length && ci !== a.current_index)
            await trx.run('UPDATE attempts SET current_index = ? WHERE id = ?', [ci, a.id]);
        return { expired: false as const, accepted, a };
    });
    if (result.expired) {
        await event(db, attemptId, 'save_rejected_after_deadline', now, { changes: changes.length });
        await finalizeAttempt(db, attemptId, 'timeout', now);
        throw new HttpError(409, 'DEADLINE_PASSED', 'Đã hết thời gian làm bài. Các thay đổi sau thời điểm hết giờ không được ghi nhận; bài đã được nộp tự động.');
    }
    return { accepted: result.accepted, serverNow: Date.now(), deadlineAt: result.a.deadline_at };
}

export async function logAttemptEvent(db: Db, user: User, attemptId: string, type: string, now = Date.now()) {
    const a = await attemptRow(db, attemptId);
    assertOwner(a, user, false);
    if (a.status !== 'in_progress') return;
    if (!['focus_lost', 'focus_returned', 'reconnected', 'offline'].includes(type)) throw badRequest('Loại sự kiện không hợp lệ.');
    const n = Number((await db.get<{ c: number }>('SELECT COUNT(*) AS c FROM attempt_events WHERE attempt_id = ?', [attemptId]))?.c ?? 0);
    if (n > 1000) return;
    await event(db, attemptId, type, now);
    if (type === 'focus_lost') await db.run('UPDATE attempts SET focus_lost_count = focus_lost_count + 1 WHERE id = ?', [attemptId]);
}

// ---------- Nộp & chấm ----------
/** Chốt bài và chấm điểm. An toàn khi gọi nhiều lần / đồng thời: chỉ lần đầu thực sự chấm. */
export async function finalizeAttempt(db: Db, attemptId: string, reason: 'manual' | 'timeout', now = Date.now(), submitKey?: string): Promise<void> {
    await db.tx(async (trx) => {
        const a = await attemptRow(trx, attemptId);
        if (a.status === 'submitted' && a.grading_status === 'graded') return;
        if (a.status === 'in_progress') {
            // hết giờ: thời điểm nộp tính bằng hạn chót, không tính độ trễ của máy chủ / mạng
            const submittedAt = Math.min(now, a.deadline_at);
            const finalReason = now > a.deadline_at ? 'timeout' : reason;
            const r = await trx.run(
                "UPDATE attempts SET status = 'submitted', submitted_at = ?, submit_reason = ?, submit_key = ? WHERE id = ? AND status = 'in_progress'",
                [submittedAt, finalReason, submitKey ?? null, attemptId]
            );
            if (r.changes === 0) return; // một yêu cầu khác đã chốt trước
            await event(trx, attemptId, 'submit', now, { reason: finalReason });
        }
        await gradeInTx(trx, attemptId);
    });
}

async function gradeInTx(trx: Db, attemptId: string) {
    const a = await attemptRow(trx, attemptId);
    const v = await getVersion(trx, a.exam_version_id);
    const keys = await getVersionKeys(trx, a.exam_version_id);
    const answers: Record<string, AnswerValue | null> = {};
    for (const [qid, s] of Object.entries(await answersOf(trx, attemptId))) answers[qid] = s.answer;
    const g = gradeAll(
        v.questions.map((q) => ({ id: q.id, type: q.type, options: q.options, score: q.score })),
        Object.fromEntries(Object.entries(keys).map(([qid, k]) => [qid, k])),
        answers,
        v.meta.settings.rounding
    );
    const now = Date.now();
    await trx.run(
        `INSERT INTO attempt_results (attempt_id, total_score, max_score, correct_count, incorrect_count, partial_count, blank_count, details_json, graded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (attempt_id) DO NOTHING`,
        [attemptId, g.totalScore, g.maxScore, g.correctCount, g.incorrectCount, g.partialCount, g.blankCount, JSON.stringify(g.details), now]
    );
    await trx.run("UPDATE attempts SET score = ?, max_score = ?, grading_status = 'graded' WHERE id = ?", [g.totalScore, g.maxScore, attemptId]);
    await event(trx, attemptId, 'graded', now, { score: g.totalScore, max: g.maxScore });
}

export async function submitAttempt(
    db: Db,
    user: User,
    attemptId: string,
    body: { changes?: unknown; reason?: unknown },
    idempotencyKey: string | undefined,
    now = Date.now()
): Promise<AttemptResult> {
    const a = await attemptRow(db, attemptId);
    assertOwner(a, user, false);
    if (a.status === 'in_progress') {
        const changes = validateChanges(body.changes);
        if (changes.length && now <= a.deadline_at) {
            const v = await getVersion(db, a.exam_version_id);
            await db.tx(async (trx) => {
                const cur = await attemptRow(trx, attemptId);
                if (cur.status === 'in_progress' && now <= cur.deadline_at) await applyChanges(trx, cur, v.questions, changes, now);
            });
        }
        await finalizeAttempt(db, attemptId, body.reason === 'timeout' ? 'timeout' : 'manual', now, idempotencyKey?.slice(0, 100));
    } else if (a.grading_status !== 'graded') {
        await finalizeAttempt(db, attemptId, 'manual', now);
    }
    return getResult(db, user, attemptId);
}

export async function sweepExpiredAttempts(db: Db, now = Date.now()): Promise<number> {
    const rows = await db.all<{ id: string }>("SELECT id FROM attempts WHERE status = 'in_progress' AND deadline_at < ? LIMIT 200", [now]);
    for (const r of rows) {
        try {
            await finalizeAttempt(db, r.id, 'timeout', now);
        } catch (err) {
            console.error('[sweep] không chốt được lượt thi', r.id, err);
        }
    }
    return rows.length;
}

// ---------- Kết quả & xem lại ----------
async function canRetake(db: Db, a: AttemptRow, meta: VersionMeta): Promise<boolean> {
    const e = await db.get<{ status: string }>('SELECT status FROM exams WHERE id = ?', [a.exam_id]);
    if (!e || e.status !== 'published' || !meta.settings.allowRetake) return false;
    if (meta.settings.maxAttempts === 0) return true;
    const done = Number(
        (await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM attempts WHERE exam_id = ? AND candidate_id = ? AND status = 'submitted'", [a.exam_id, a.candidate_id]))?.c ?? 0
    );
    return done < meta.settings.maxAttempts;
}

export async function getResult(db: Db, user: User, attemptId: string): Promise<AttemptResult> {
    let a = await attemptRow(db, attemptId);
    assertOwner(a, user);
    // đã hết giờ nhưng bộ quét chưa kịp chốt: chốt ngay
    if (a.status === 'in_progress' && a.deadline_at < Date.now()) {
        await finalizeAttempt(db, attemptId, 'timeout');
        a = await attemptRow(db, attemptId);
    }
    if (a.status !== 'submitted' || a.grading_status !== 'graded') throw conflict('NOT_SUBMITTED', 'Bài thi chưa được nộp và chấm.');
    const r = await db.get<{
        total_score: number;
        max_score: number;
        correct_count: number;
        incorrect_count: number;
        partial_count: number;
        blank_count: number;
        details_json: string;
    }>('SELECT * FROM attempt_results WHERE attempt_id = ?', [attemptId]);
    if (!r) throw conflict('NOT_GRADED', 'Chưa có kết quả chấm.');
    const v = await getVersion(db, a.exam_version_id);
    const details = parseJson<{ questionId: string; outcome: QuestionOutcome; earned: number; max: number }[]>(r.details_json, []);
    const byId = new Map(v.questions.map((q) => [q.id, q]));
    const s = v.meta.settings;
    const total = v.questions.length;
    return {
        attemptId: a.id,
        exam: {
            id: a.exam_id,
            title: v.meta.title,
            subject: v.meta.subject,
            examCode: v.meta.examCode,
            description: v.meta.description,
            durationSeconds: v.meta.durationSeconds,
            totalQuestions: v.meta.totalQuestions,
            totalScore: v.meta.totalScore,
            versionNo: v.versionNo
        },
        totalScore: r.total_score,
        maxScore: r.max_score,
        correctCount: r.correct_count,
        incorrectCount: r.incorrect_count,
        partialCount: r.partial_count,
        blankCount: r.blank_count,
        answeredCount: total - r.blank_count,
        totalQuestions: total,
        startedAt: a.started_at,
        submittedAt: a.submitted_at as number,
        durationUsedSeconds: Math.max(0, Math.round(((a.submitted_at as number) - a.started_at) / 1000)),
        submitReason: (a.submit_reason ?? 'manual') as 'manual' | 'timeout',
        questions: details.map((d) => {
            const q = byId.get(d.questionId);
            return {
                questionId: d.questionId,
                number: q?.number ?? 0,
                label: q?.label ?? '',
                section: q?.section ?? '',
                type: q?.type ?? 'single_choice',
                outcome: d.outcome,
                earned: d.earned,
                max: d.max
            };
        }),
        policy: {
            allowReviewAnswers: s.allowReviewAnswers,
            allowViewCorrect: s.allowReviewAnswers && s.allowViewCorrect,
            allowViewExplanation: s.allowReviewAnswers && s.allowViewExplanation,
            canRetake: user.role === 'candidate' ? await canRetake(db, a, v.meta) : false
        }
    };
}

export async function getReview(db: Db, user: User, attemptId: string): Promise<AttemptReview> {
    const result = await getResult(db, user, attemptId); // đã kiểm tra quyền + đã nộp
    const isAdmin = user.role === 'admin';
    if (!isAdmin && !result.policy.allowReviewAnswers) throw forbidden('Đề thi này không cho phép xem lại bài làm.');
    const a = await attemptRow(db, attemptId);
    const v = await getVersion(db, a.exam_version_id);
    const keys = await getVersionKeys(db, a.exam_version_id);
    const answers = await answersOf(db, attemptId);
    const outcome = new Map(result.questions.map((q) => [q.questionId, q]));
    const showCorrect = isAdmin || result.policy.allowViewCorrect;
    const showExpl = isAdmin || result.policy.allowViewExplanation;
    return {
        attemptId,
        exam: result.exam,
        policy: result.policy,
        questions: v.questions.map((q) => ({
            ...q,
            yourAnswer: answers[q.id]?.answer ?? null,
            correctAnswer: showCorrect ? keys[q.id]?.correctAnswer ?? null : null,
            acceptedAnswers: showCorrect ? keys[q.id]?.acceptedAnswers ?? [] : [],
            explanation: showExpl ? keys[q.id]?.explanation || null : null,
            outcome: outcome.get(q.id)?.outcome ?? 'blank',
            earned: outcome.get(q.id)?.earned ?? 0
        }))
    };
}

export async function listMyAttempts(db: Db, user: User): Promise<MyAttemptItem[]> {
    const rows = await db.all<AttemptRow & { meta_json: string }>(
        `SELECT a.*, v.meta_json FROM attempts a JOIN exam_versions v ON v.id = a.exam_version_id
         WHERE a.candidate_id = ? ORDER BY a.started_at DESC LIMIT 200`,
        [user.id]
    );
    return rows.map((r) => {
        const m = parseJson<VersionMeta>(r.meta_json, {} as VersionMeta);
        return {
            id: r.id,
            examId: r.exam_id,
            examTitle: m.title,
            examCode: m.examCode,
            status: r.status,
            startedAt: r.started_at,
            submittedAt: r.submitted_at,
            deadlineAt: r.deadline_at,
            score: r.score,
            maxScore: r.max_score
        };
    });
}

// ---------- Quản trị: kết quả & lịch sử ----------
export async function adminListAttempts(db: Db, f: { examId?: string; status?: string; q?: string }) {
    const where: string[] = [];
    const params: string[] = [];
    if (f.examId) {
        where.push('a.exam_id = ?');
        params.push(f.examId);
    }
    if (f.status === 'in_progress' || f.status === 'submitted') {
        where.push('a.status = ?');
        params.push(f.status);
    }
    if (f.q) {
        where.push('(LOWER(u.username) LIKE ? OR LOWER(u.display_name) LIKE ?)');
        params.push(`%${f.q.toLowerCase()}%`, `%${f.q.toLowerCase()}%`);
    }
    const rows = await db.all<AttemptRow & { meta_json: string; version_no: number; username: string; display_name: string }>(
        `SELECT a.*, v.meta_json, v.version_no, u.username, u.display_name FROM attempts a
         JOIN exam_versions v ON v.id = a.exam_version_id JOIN users u ON u.id = a.candidate_id
         ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY a.started_at DESC LIMIT 500`,
        params
    );
    return rows.map((r) => {
        const m = parseJson<VersionMeta>(r.meta_json, {} as VersionMeta);
        return {
            id: r.id,
            examId: r.exam_id,
            examTitle: m.title,
            examCode: m.examCode,
            versionNo: r.version_no,
            candidate: { id: r.candidate_id, username: r.username, displayName: r.display_name },
            status: r.status,
            startedAt: r.started_at,
            deadlineAt: r.deadline_at,
            submittedAt: r.submitted_at,
            submitReason: r.submit_reason,
            score: r.score,
            maxScore: r.max_score,
            focusLostCount: r.focus_lost_count
        };
    });
}

export async function adminAttemptEvents(db: Db, attemptId: string) {
    await attemptRow(db, attemptId);
    return (await db.all<{ type: string; at: number; details_json: string }>('SELECT type, at, details_json FROM attempt_events WHERE attempt_id = ? ORDER BY at', [attemptId])).map(
        (e) => ({ type: e.type, at: e.at, details: parseJson(e.details_json, {}) })
    );
}

export async function resultsCsv(db: Db, examId: string): Promise<string> {
    const list = await adminListAttempts(db, { examId });
    const esc = (v: unknown) => {
        const s = v === null || v === undefined ? '' : String(v);
        const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; // chống chèn công thức khi mở bằng Excel
        return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const iso = (t: number | null) => (t ? new Date(t).toISOString() : '');
    const lines = [
        ['Mã lượt thi', 'Tên đăng nhập', 'Họ tên', 'Mã đề', 'Phiên bản', 'Trạng thái', 'Bắt đầu', 'Nộp bài', 'Cách nộp', 'Điểm', 'Điểm tối đa', 'Số lần rời cửa sổ'].join(',')
    ];
    for (const r of list)
        lines.push(
            [r.id, r.candidate.username, r.candidate.displayName, r.examCode, r.versionNo, r.status, iso(r.startedAt), iso(r.submittedAt), r.submitReason, r.score, r.maxScore, r.focusLostCount]
                .map(esc)
                .join(',')
        );
    return '\uFEFF' + lines.join('\r\n');
}
