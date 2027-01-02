// Kiểm thử luồng làm bài qua API thật, với đề mẫu có đáp án biết trước (tests/fixtures/de-mau-minh-hoa.json).
// Tương ứng nhóm "kiểm thử bài thi": bắt đầu, lưu, khôi phục, đánh dấu, xoá đáp án, hàng đợi ngoại tuyến (seq),
// hết giờ, tự nộp, nộp trùng / đồng thời, chấm điểm, quyền xem lại, giới hạn lượt, phiên bản đề, bảo mật API.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { AnswerValue, AttemptResult, AttemptReview, AttemptState, PublicQuestion } from '../shared/types.ts';
import { sweepExpiredAttempts } from '../server/services/attempts.ts';
import { demoExamJson } from './fixtures/make-fixtures.ts';
import { adminClient, bootServer, candidateClient, Client, stopServer, uploadImport, waitImport, type TestServer } from './helpers.ts';

let s: TestServer;
let admin: Client;
let examId: string;

/** Đáp án đúng của đề mẫu theo thứ tự câu */
const CORRECT: AnswerValue[] = [
    { choice: 'A' },
    { choice: 'B' },
    { choice: 'C' },
    { choice: 'D' },
    { choice: 'C' },
    { choice: 'C' },
    { values: { a: true, b: false, c: true, d: true } },
    { values: { a: true, b: true, c: false, d: false } },
    { pairs: { '1': 'b', '2': 'c', '3': 'a' } },
    { text: '29' },
    { text: '9' },
    { text: '0,47' },
    { text: '1' }
];

async function publishDemo(settings: Record<string, unknown> = {}): Promise<string> {
    const json = demoExamJson();
    Object.assign(json.exam.settings, settings);
    const up = await uploadImport(admin, { exam: [Buffer.from(JSON.stringify(json)), 'de-mau.json'] });
    assert.equal(up.status, 202, up.text);
    const job = await waitImport(s, admin, up.json.id);
    assert.equal(job.status, 'done', job.error);
    await admin.post(`/api/admin/exams/${job.examId}/verify-all`, {});
    const r = await admin.post(`/api/admin/exams/${job.examId}/publish`);
    assert.equal(r.status, 200, r.text);
    return job.examId;
}

async function start(c: Client, id = examId): Promise<{ attemptId: string; state: AttemptState }> {
    const r = await c.post(`/api/exams/${id}/attempts`);
    assert.ok(r.status === 201 || r.status === 200, r.text);
    const st = await c.get(`/api/attempts/${r.json.attemptId}`);
    assert.equal(st.status, 200, st.text);
    return { attemptId: r.json.attemptId, state: st.json };
}

let seq = 1;
function change(q: PublicQuestion, answer: AnswerValue | null | undefined, flagged?: boolean) {
    return { questionId: q.id, answer, flagged, seq: seq++ };
}

before(async () => {
    s = await bootServer();
    admin = await adminClient(s);
    examId = await publishDemo();
});
after(async () => {
    await stopServer(s);
});

test('1. Trang hướng dẫn lấy từ đề đã xuất bản; chưa bấm BẮT ĐẦU thì chưa có lượt thi / chưa tính giờ', async () => {
    const c = await candidateClient(s, 'ts01');
    const r = await c.get(`/api/exams/${examId}`);
    assert.equal(r.status, 200);
    assert.equal(r.json.exam.durationSeconds, 1800);
    assert.equal(r.json.exam.totalQuestions, 13);
    assert.equal(r.json.exam.totalScore, 10);
    assert.match(r.json.exam.settings.instructions, /13 câu/);
    assert.deepEqual(r.json.exam.sections.map((x: { count: number }) => x.count), [6, 2, 1, 4]);
    assert.equal(r.json.mine.activeAttemptId, null);
    assert.equal((await c.get('/api/me/attempts')).json.attempts.length, 0);
    const n = await s.db.get<{ c: number }>('SELECT COUNT(*) AS c FROM attempts');
    assert.equal(Number(n?.c), 0);

    const t0 = Date.now();
    const { state } = await start(c);
    assert.equal(state.status, 'in_progress');
    assert.ok(state.startedAt >= t0 - 5 && state.startedAt <= Date.now());
    assert.equal(state.deadlineAt - state.startedAt, 1800 * 1000);
    assert.ok(Math.abs(state.serverNow - Date.now()) < 5000);
    assert.equal(state.questions.length, 13);
});

test('2. Bấm BẮT ĐẦU nhiều lần / đồng thời chỉ tạo một lượt; quản trị viên không làm bài được', async () => {
    const c = await candidateClient(s, 'ts02');
    const rs = await Promise.all([1, 2, 3, 4].map(() => c.post(`/api/exams/${examId}/attempts`)));
    const ids = new Set(rs.map((r) => r.json.attemptId));
    assert.equal(ids.size, 1);
    assert.equal(rs.filter((r) => r.status === 201).length, 1);
    const again = await c.post(`/api/exams/${examId}/attempts`);
    assert.equal(again.status, 200);
    assert.equal(again.json.resumed, true);
    assert.equal((await admin.post(`/api/exams/${examId}/attempts`)).status, 403);
});

test('3. Lưu đáp án từng dạng câu, đánh dấu xem lại, vị trí câu; tải lại trang khôi phục đầy đủ', async () => {
    const c = await candidateClient(s, 'ts03');
    const { attemptId, state } = await start(c);
    const q = state.questions;
    const r = await c.put(`/api/attempts/${attemptId}/answers`, {
        changes: [change(q[0], { choice: 'B' }), change(q[6], { values: { a: true, b: false } }, true), change(q[8], { pairs: { '1': 'b' } }), change(q[9], { text: ' 29 ' })],
        currentIndex: 9
    });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.accepted.length, 4);
    // chỉ đánh dấu, chưa trả lời
    await c.put(`/api/attempts/${attemptId}/answers`, { changes: [change(q[12], undefined, true)] });

    // "tải lại trang": phiên đăng nhập mới của cùng thí sinh
    const c2 = new Client(s.base);
    await c2.post('/api/auth/login', { username: 'ts03', password: 'matkhau-thisinh' });
    const st = (await c2.get(`/api/attempts/${attemptId}`)).json as AttemptState;
    assert.equal(st.currentIndex, 9);
    assert.deepEqual(st.answers[q[0].id].answer, { choice: 'B' });
    assert.deepEqual(st.answers[q[6].id].answer, { values: { a: true, b: false } });
    assert.equal(st.answers[q[6].id].flagged, true);
    assert.deepEqual(st.answers[q[8].id].answer, { pairs: { '1': 'b' } });
    // lưu đúng như thí sinh gõ; việc bỏ khoảng trắng thừa thuộc về bước chấm
    assert.deepEqual(st.answers[q[9].id].answer, { text: ' 29 ' });
    assert.equal(st.answers[q[12].id].answer, null);
    assert.equal(st.answers[q[12].id].flagged, true);
    // đồng hồ không bị đặt lại khi tải lại
    assert.equal(st.deadlineAt, state.deadlineAt);
    // bắt đầu lại từ trang hướng dẫn -> vào tiếp lượt cũ
    const info = await c2.get(`/api/exams/${examId}`);
    assert.equal(info.json.mine.activeAttemptId, attemptId);
});

test('4. Xoá đáp án, bỏ đánh dấu; đáp án sai định dạng / câu không thuộc đề bị từ chối', async () => {
    const c = await candidateClient(s, 'ts04');
    const { attemptId, state } = await start(c);
    const q = state.questions;
    await c.put(`/api/attempts/${attemptId}/answers`, { changes: [change(q[1], { choice: 'C' }, true)] });
    let r = await c.put(`/api/attempts/${attemptId}/answers`, { changes: [change(q[1], null, false)] });
    assert.equal(r.status, 200);
    const st = (await c.get(`/api/attempts/${attemptId}`)).json as AttemptState;
    assert.equal(st.answers[q[1].id].answer, null);
    assert.equal(st.answers[q[1].id].flagged, false);

    for (const bad of [
        change(q[0], { choice: 'E' }),
        change(q[0], { text: 'A' }),
        change(q[6], { values: { e: true } }),
        change(q[8], { pairs: { '9': 'a' } }),
        change(q[9], { text: 'x'.repeat(500) }),
        { questionId: 'khong-co', answer: { choice: 'A' }, seq: seq++ },
        { questionId: q[0].id, answer: { choice: 'A' }, seq: -1 }
    ]) {
        r = await c.put(`/api/attempts/${attemptId}/answers`, { changes: [bad] });
        assert.equal(r.status, 400, JSON.stringify(bad));
    }
});

test('5. Hàng đợi ngoại tuyến: gửi lại theo seq, bản cũ tới sau không ghi đè bản mới', async () => {
    const c = await candidateClient(s, 'ts05');
    const { attemptId, state } = await start(c);
    const q = state.questions[2];
    const newer = { questionId: q.id, answer: { choice: 'D' }, seq: 20 };
    const older = { questionId: q.id, answer: { choice: 'A' }, seq: 10 };
    let r = await c.put(`/api/attempts/${attemptId}/answers`, { changes: [newer] });
    assert.deepEqual(r.json.accepted, [{ questionId: q.id, seq: 20 }]);
    r = await c.put(`/api/attempts/${attemptId}/answers`, { changes: [older] });
    assert.equal(r.status, 200);
    // vẫn được xác nhận để máy khách xoá khỏi hàng đợi, nhưng không ghi đè
    assert.deepEqual(r.json.accepted, [{ questionId: q.id, seq: 10 }]);
    // gửi lại cùng một thay đổi (mạng chập chờn) không gây lỗi
    r = await c.put(`/api/attempts/${attemptId}/answers`, { changes: [newer, newer] });
    assert.equal(r.status, 200);
    const st = (await c.get(`/api/attempts/${attemptId}`)).json as AttemptState;
    assert.deepEqual(st.answers[q.id].answer, { choice: 'D' });
    assert.equal(st.answers[q.id].seq, 20);
});

test('6. Thí sinh khác không xem / sửa / nộp được bài của người khác', async () => {
    const owner = await candidateClient(s, 'ts06a');
    const other = await candidateClient(s, 'ts06b');
    const { attemptId, state } = await start(owner);
    for (const r of [
        await other.get(`/api/attempts/${attemptId}`),
        await other.put(`/api/attempts/${attemptId}/answers`, { changes: [change(state.questions[0], { choice: 'A' })] }),
        await other.post(`/api/attempts/${attemptId}/submit`, {})
    ])
        assert.equal(r.status, 404);
    const anon = new Client(s.base);
    assert.equal((await anon.get(`/api/attempts/${attemptId}`)).status, 401);
    assert.equal((await anon.post(`/api/exams/${examId}/attempts`)).status, 401);
    assert.equal((await owner.get(`/api/attempts/${attemptId}/result`)).status, 409); // chưa nộp
});

test('7. Chấm điểm đúng với đáp án biết trước: làm đúng hết được 10; bài làm hỗn hợp tính đúng từng phần', async () => {
    const c = await candidateClient(s, 'ts07');
    const { attemptId, state } = await start(c);
    await c.put(`/api/attempts/${attemptId}/answers`, { changes: state.questions.map((q, i) => change(q, CORRECT[i])) });
    const r = await c.post(`/api/attempts/${attemptId}/submit`, {});
    assert.equal(r.status, 200, r.text);
    const res = r.json as AttemptResult;
    assert.equal(res.totalScore, 10);
    assert.equal(res.maxScore, 10);
    assert.equal(res.correctCount, 13);
    assert.equal(res.blankCount, 0);

    const c2 = await candidateClient(s, 'ts07b');
    const b = await start(c2);
    const q = b.state.questions;
    const mixed: (AnswerValue | null)[] = [
        { choice: 'A' }, // đúng 0,5
        { choice: 'A' }, // sai
        null, // bỏ trống
        { choice: 'D' }, // đúng 0,5
        { choice: 'C' }, // đúng 0,5
        { choice: 'B' }, // sai
        { values: { a: true, b: false, c: true, d: false } }, // 3/4 ý -> 0,5
        { values: { a: true, b: true, c: false, d: false } }, // 4/4 -> 1
        { pairs: { '1': 'b', '2': 'c', '3': 'd' } }, // 2/3 cặp -> 0,6667
        { text: '29' }, // 1
        { text: ' 9 ' }, // khoảng trắng thừa -> 1
        { text: '0.47' }, // dấu chấm thập phân tương đương dấu phẩy -> 1
        { text: '2' } // sai
    ];
    await c2.put(`/api/attempts/${b.attemptId}/answers`, { changes: q.map((x, i) => change(x, mixed[i])).filter((ch) => ch.answer !== null) });
    const r2 = (await c2.post(`/api/attempts/${b.attemptId}/submit`, {})).json as AttemptResult;
    assert.equal(r2.totalScore, 6.67);
    assert.equal(r2.correctCount, 7);
    assert.equal(r2.partialCount, 2);
    assert.equal(r2.incorrectCount, 3);
    assert.equal(r2.blankCount, 1);
    assert.equal(r2.answeredCount, 12);
    assert.deepEqual(r2.questions.map((x) => x.outcome), ['correct', 'incorrect', 'blank', 'correct', 'correct', 'incorrect', 'partial', 'correct', 'partial', 'correct', 'correct', 'correct', 'incorrect']);
    assert.equal(r2.questions[6].earned, 0.5);
    assert.ok(Math.abs(r2.questions[8].earned - 2 / 3) < 0.001);
    assert.equal(r2.submitReason, 'manual');
});

test('8. Nộp bài trùng / đồng thời chỉ chấm một lần; sau khi nộp không sửa được đáp án', async () => {
    const c = await candidateClient(s, 'ts08');
    const { attemptId, state } = await start(c);
    await c.put(`/api/attempts/${attemptId}/answers`, { changes: [change(state.questions[0], CORRECT[0])] });
    const rs = await Promise.all([1, 2, 3, 4, 5].map((i) => c.post(`/api/attempts/${attemptId}/submit`, {}, { 'idempotency-key': `k${i % 2}` })));
    for (const r of rs) {
        assert.equal(r.status, 200, r.text);
        assert.equal(r.json.totalScore, 0.5);
        assert.equal(r.json.submittedAt, rs[0].json.submittedAt);
    }
    const nRes = await s.db.get<{ c: number }>('SELECT COUNT(*) AS c FROM attempt_results WHERE attempt_id = ?', [attemptId]);
    assert.equal(Number(nRes?.c), 1);
    const nEv = await s.db.get<{ c: number }>("SELECT COUNT(*) AS c FROM attempt_events WHERE attempt_id = ? AND type = 'submit'", [attemptId]);
    assert.equal(Number(nEv?.c), 1);
    const late = await c.put(`/api/attempts/${attemptId}/answers`, { changes: [change(state.questions[1], CORRECT[1])] });
    assert.equal(late.status, 409);
    assert.equal(late.json.error.code, 'ALREADY_SUBMITTED');
    // phòng thi không còn trả câu hỏi / đáp án sau khi nộp
    const st = (await c.get(`/api/attempts/${attemptId}`)).json as AttemptState;
    assert.equal(st.status, 'submitted');
    assert.equal(st.questions.length, 0);
    // nộp kèm các thay đổi chưa kịp lưu (lần nộp cuối)
    const c2 = await candidateClient(s, 'ts08b');
    const b = await start(c2);
    const r = await c2.post(`/api/attempts/${b.attemptId}/submit`, { changes: [change(b.state.questions[9], CORRECT[9])] });
    assert.equal(r.json.totalScore, 1);
});

test('9. Hết giờ: thay đổi gửi sau hạn chót bị từ chối, bài tự nộp với thời điểm nộp = hạn chót', async () => {
    const c = await candidateClient(s, 'ts09');
    const { attemptId, state } = await start(c);
    await c.put(`/api/attempts/${attemptId}/answers`, { changes: [change(state.questions[0], CORRECT[0])] });
    // giả lập đã qua 30 phút: dời mốc thời gian của lượt thi về quá khứ
    const now = Date.now();
    await s.db.run('UPDATE attempts SET started_at = ?, deadline_at = ? WHERE id = ?', [now - 1801_000, now - 1000, attemptId]);
    const r = await c.put(`/api/attempts/${attemptId}/answers`, { changes: [change(state.questions[1], CORRECT[1])] });
    assert.equal(r.status, 409);
    assert.equal(r.json.error.code, 'DEADLINE_PASSED');
    const res = (await c.get(`/api/attempts/${attemptId}/result`)).json as AttemptResult;
    assert.equal(res.submitReason, 'timeout');
    assert.equal(res.submittedAt, now - 1000);
    assert.equal(res.totalScore, 0.5); // chỉ tính đáp án lưu trước hạn chót
    assert.equal(res.durationUsedSeconds, 1800);
    // nộp kèm thay đổi sau hạn chót cũng không được tính
    const c2 = await candidateClient(s, 'ts09b');
    const b = await start(c2);
    await s.db.run('UPDATE attempts SET deadline_at = ? WHERE id = ?', [Date.now() - 1, b.attemptId]);
    const r2 = await c2.post(`/api/attempts/${b.attemptId}/submit`, { changes: [change(b.state.questions[0], CORRECT[0])] });
    assert.equal(r2.status, 200);
    assert.equal(r2.json.totalScore, 0);
    assert.equal(r2.json.submitReason, 'timeout');
});

test('10. Thí sinh đóng trình duyệt: bộ quét tự nộp các lượt đã hết giờ; mở lại trang thấy kết quả', async () => {
    const c = await candidateClient(s, 'ts10');
    const { attemptId, state } = await start(c);
    await c.put(`/api/attempts/${attemptId}/answers`, { changes: [change(state.questions[3], CORRECT[3])] });
    await s.db.run('UPDATE attempts SET deadline_at = ? WHERE id = ?', [Date.now() - 1000, attemptId]);
    const n = await sweepExpiredAttempts(s.db);
    assert.ok(n >= 1);
    const row = await s.db.get<{ status: string; grading_status: string }>('SELECT status, grading_status FROM attempts WHERE id = ?', [attemptId]);
    assert.equal(row?.status, 'submitted');
    assert.equal(row?.grading_status, 'graded');
    const st = (await c.get(`/api/attempts/${attemptId}`)).json as AttemptState;
    assert.equal(st.status, 'submitted');
    const res = (await c.get(`/api/attempts/${attemptId}/result`)).json as AttemptResult;
    assert.equal(res.totalScore, 0.5);
    assert.equal(res.submitReason, 'timeout');
    // lượt hết giờ nhưng chưa được quét: đọc trạng thái cũng tự chốt
    const c2 = await candidateClient(s, 'ts10b');
    const b = await start(c2);
    await s.db.run('UPDATE attempts SET deadline_at = ? WHERE id = ?', [Date.now() - 1000, b.attemptId]);
    assert.equal(((await c2.get(`/api/attempts/${b.attemptId}`)).json as AttemptState).status, 'submitted');
});

test('11. Kết quả & xem lại theo cấu hình đề: có/không hiện đáp án đúng, lời giải, cho xem lại', async () => {
    const c = await candidateClient(s, 'ts11');
    const { attemptId, state } = await start(c);
    await c.post(`/api/attempts/${attemptId}/submit`, { changes: [change(state.questions[0], CORRECT[0])] });
    const full = (await c.get(`/api/attempts/${attemptId}/review`)).json as AttemptReview;
    assert.deepEqual(full.questions[1].correctAnswer, CORRECT[1]);
    assert.match(full.questions[9].explanation ?? '', /u_1 \+ 9d/);
    assert.deepEqual(full.questions[0].yourAnswer, CORRECT[0]);

    const noCorrect = await publishDemo({ allowViewCorrect: false, allowViewExplanation: false });
    const c2 = await candidateClient(s, 'ts11b');
    const b = await start(c2, noCorrect);
    await c2.post(`/api/attempts/${b.attemptId}/submit`, {});
    const res = (await c2.get(`/api/attempts/${b.attemptId}/result`)).json as AttemptResult;
    assert.equal(res.policy.allowViewCorrect, false);
    const rv = await c2.get(`/api/attempts/${b.attemptId}/review`);
    assert.equal(rv.status, 200);
    assert.ok((rv.json as AttemptReview).questions.every((q) => q.correctAnswer === null && q.explanation === null && q.acceptedAnswers.length === 0));
    assert.doesNotMatch(rv.text, /u_1 \+ 9d/);

    const noReview = await publishDemo({ allowReviewAnswers: false });
    const c3 = await candidateClient(s, 'ts11c');
    const d = await start(c3, noReview);
    await c3.post(`/api/attempts/${d.attemptId}/submit`, {});
    assert.equal((await c3.get(`/api/attempts/${d.attemptId}/review`)).status, 403);
    assert.equal((await c3.get(`/api/attempts/${d.attemptId}/result`)).status, 200);
    // quản trị viên luôn xem được chi tiết để chấm/đối chiếu
    const ad = await admin.get(`/api/admin/attempts/${d.attemptId}`);
    assert.equal(ad.status, 200);
    assert.ok(ad.json.review.questions[0].correctAnswer);
});

test('12. Làm lại: theo giới hạn lượt của đề; đề chỉ cho làm một lần thì chặn lượt thứ hai', async () => {
    const once = await publishDemo({ allowRetake: false });
    const c = await candidateClient(s, 'ts12');
    const a = await start(c, once);
    await c.post(`/api/attempts/${a.attemptId}/submit`, {});
    let r = await c.post(`/api/exams/${once}/attempts`);
    assert.equal(r.status, 409);
    assert.equal(r.json.error.code, 'NO_RETAKE');
    assert.equal((await c.get(`/api/exams/${once}`)).json.mine.canStart, false);

    const two = await publishDemo({ allowRetake: true, maxAttempts: 2 });
    const first = await start(c, two);
    await c.post(`/api/attempts/${first.attemptId}/submit`, {});
    const res = (await c.get(`/api/attempts/${first.attemptId}/result`)).json as AttemptResult;
    assert.equal(res.policy.canRetake, true);
    const second = await start(c, two);
    assert.notEqual(second.attemptId, first.attemptId);
    await c.post(`/api/attempts/${second.attemptId}/submit`, {});
    r = await c.post(`/api/exams/${two}/attempts`);
    assert.equal(r.status, 409);
    assert.equal(r.json.error.code, 'MAX_ATTEMPTS');
    const mine = (await c.get('/api/me/attempts')).json.attempts;
    assert.equal(mine.filter((x: { examId: string }) => x.examId === two).length, 2);
});

test('13. Phiên bản đề: sửa đáp án và xuất bản lại không làm thay đổi kết quả cũ; lượt mới dùng bản mới', async () => {
    const id = await publishDemo();
    const c = await candidateClient(s, 'ts13');
    const a = await start(c, id);
    await c.post(`/api/attempts/${a.attemptId}/submit`, { changes: [change(a.state.questions[0], { choice: 'A' })] });
    const before = (await c.get(`/api/attempts/${a.attemptId}/result`)).json as AttemptResult;
    assert.equal(before.totalScore, 0.5);

    // một lượt đang làm dở khi đề được xuất bản lại vẫn dùng bản cũ
    const c2 = await candidateClient(s, 'ts13b');
    const inProgress = await start(c2, id);

    const exam = (await admin.get(`/api/admin/exams/${id}`)).json;
    const q1 = exam.questions[0];
    let r = await admin.put(`/api/admin/questions/${q1.id}/answer-key`, { correctAnswer: { choice: 'B' } });
    assert.equal(r.status, 200);
    await admin.patch(`/api/admin/questions/${q1.id}`, { content: q1.content + ' (đã sửa)' });
    // chưa xuất bản lại: thí sinh vẫn thấy bản 1
    assert.equal((await c.get(`/api/exams/${id}`)).json.exam.versionNo, 1);
    assert.equal((await admin.post(`/api/admin/exams/${id}/publish`)).status, 409); // đáp án vừa sửa chưa xác nhận
    await admin.post(`/api/admin/questions/${q1.id}/verify`);
    r = await admin.post(`/api/admin/exams/${id}/publish`);
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.versionNo, 2);

    const after = (await c.get(`/api/attempts/${a.attemptId}/result`)).json as AttemptResult;
    assert.equal(after.totalScore, 0.5);
    assert.equal(after.exam.versionNo, 1);
    const old = (await c2.get(`/api/attempts/${inProgress.attemptId}`)).json as AttemptState;
    assert.doesNotMatch(old.questions[0].content, /đã sửa/);
    const r2 = (await c2.post(`/api/attempts/${inProgress.attemptId}/submit`, { changes: [change(old.questions[0], { choice: 'A' })] })).json as AttemptResult;
    assert.equal(r2.totalScore, 0.5);

    const c3 = await candidateClient(s, 'ts13c');
    const n = await start(c3, id);
    assert.match(n.state.questions[0].content, /đã sửa/);
    const r3 = (await c3.post(`/api/attempts/${n.attemptId}/submit`, { changes: [change(n.state.questions[0], { choice: 'B' })] })).json as AttemptResult;
    assert.equal(r3.totalScore, 0.5);
    assert.equal(r3.exam.versionNo, 2);
    // đề đã có bài làm thì không xoá được (chỉ ẩn / lưu trữ)
    const del = await admin.del(`/api/admin/exams/${id}`);
    assert.equal(del.status, 409);
    assert.equal((await admin.post(`/api/admin/exams/${id}/status`, { action: 'hide' })).status, 200);
    assert.ok(!(await c3.get('/api/exams')).json.exams.some((e: { id: string }) => e.id === id));
    // kết quả cũ vẫn xem được sau khi ẩn đề
    assert.equal((await c.get(`/api/attempts/${a.attemptId}/result`)).status, 200);
});

test('14. Bảo vệ API: thiếu header chống CSRF hoặc khác nguồn bị chặn; đăng nhập sai nhiều lần bị khoá tạm', async () => {
    const c = await candidateClient(s, 'ts14');
    const raw = await fetch(`${s.base}/api/exams/${examId}/attempts`, { method: 'POST', headers: { cookie: c.cookie } });
    assert.equal(raw.status, 403);
    const cross = await c.req('POST', `/api/exams/${examId}/attempts`, {}, { origin: 'https://trang-khac.example' });
    assert.equal(cross.status, 403);
    assert.equal((await s.db.get<{ c: number }>("SELECT COUNT(*) AS c FROM attempts a JOIN users u ON u.id = a.candidate_id WHERE u.username = 'ts14'"))?.c, 0);
    // cookie phiên là httpOnly
    const login = await fetch(`${s.base}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-requested-with': 'vsat-cbt' },
        body: JSON.stringify({ username: 'ts14', password: 'matkhau-thisinh' })
    });
    assert.match(login.headers.get('set-cookie') ?? '', /HttpOnly/i);
    assert.match(login.headers.get('set-cookie') ?? '', /SameSite=Lax/i);
    const x = new Client(s.base);
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await x.post('/api/auth/login', { username: 'ts14', password: 'sai-mat-khau' })).status;
    assert.equal(last, 429);
});

test('15. Rời tab được ghi nhận để quản trị viên xem; xuất CSV kết quả; danh sách lượt thi', async () => {
    const c = await candidateClient(s, 'ts15');
    const { attemptId } = await start(c);
    assert.equal((await c.post(`/api/attempts/${attemptId}/events`, { type: 'focus_lost' })).status, 200);
    assert.equal((await c.post(`/api/attempts/${attemptId}/events`, { type: 'focus_returned' })).status, 200);
    assert.equal((await c.post(`/api/attempts/${attemptId}/events`, { type: 'hack' })).status, 400);
    await c.post(`/api/attempts/${attemptId}/submit`, {});
    const d = await admin.get(`/api/admin/attempts/${attemptId}`);
    assert.equal(d.status, 200);
    assert.ok(d.json.events.some((e: { type: string }) => e.type === 'focus_lost'));
    assert.equal(d.json.attempt.focusLostCount, 1);
    const csv = await admin.get(`/api/admin/exams/${examId}/results.csv`);
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get('content-type') ?? '', /text\/csv/);
    assert.match(csv.text, /ts15/);
    const list = await admin.get(`/api/admin/attempts?examId=${examId}`);
    assert.ok(list.json.attempts.length >= 5);
});
