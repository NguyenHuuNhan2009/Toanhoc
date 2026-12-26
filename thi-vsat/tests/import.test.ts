// Kiểm thử nhập đề qua API thật (multer -> hàng đợi -> bộ tách -> CSDL), dùng các file sinh ra có đáp án biết trước.
// Tương ứng nhóm "kiểm thử nhập đề" trong yêu cầu: PDF chữ, PDF scan, DOCX, TXT + file đáp án riêng, ảnh, JSON,
// file sai định dạng / đổi đuôi / quá dung lượng, đếm câu, khớp đáp án, hình, cờ thiếu đáp án, cờ OCR, chặn xuất bản.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AdminExam, AdminQuestion, ImportJobView } from '../shared/types.ts';
import { collectMediaIds } from '../shared/content.ts';
import { adminClient, bootServer, candidateClient, stopServer, uploadImport, waitImport, type Client, type TestServer } from './helpers.ts';
import { DOCX_KEY, makeDocx, makeQuestionPng, makeScanPdf, makeTextPdf, SCAN_KEY, TEXT_PDF_KEY, TXT_ANSWERS, TXT_EXAM } from './fixtures/builders.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
let s: TestServer;
let admin: Client;

before(async () => {
    s = await bootServer();
    admin = await adminClient(s);
});
after(async () => {
    await stopServer(s);
});

async function importFiles(files: Parameters<typeof uploadImport>[1]): Promise<{ job: ImportJobView; exam: AdminExam }> {
    const up = await uploadImport(admin, files);
    assert.equal(up.status, 202, up.text);
    const job = (await waitImport(s, admin, up.json.id)) as ImportJobView;
    assert.equal(job.status, 'done', `nhập thất bại: ${job.error} ${JSON.stringify(job.log)}`);
    const r = await admin.get(`/api/admin/exams/${job.examId}`);
    assert.equal(r.status, 200);
    return { job, exam: r.json as AdminExam };
}

const key = (q: AdminQuestion) => q.answerKey.correctAnswer;
const codes = (q: AdminQuestion) => q.issues.map((i) => i.code);

test('1. PDF có lớp chữ: đủ câu theo từng phần, đúng dạng câu, khớp đáp án theo phần, giữ hình, đọc thời gian', { timeout: 60_000 }, async () => {
    const { job, exam } = await importFiles({ exam: [await makeTextPdf(), 'de-kiem-thu.pdf'] });
    assert.equal(exam.questions.length, 8);
    assert.equal(job.summary?.questionCount, 8);
    assert.equal(exam.status, 'draft');
    assert.equal(exam.durationSeconds, 90 * 60);
    assert.equal(exam.examCode, 'KT01');
    const [p1, p2, p3] = [exam.questions.slice(0, 4), exam.questions.slice(4, 6), exam.questions.slice(6)];
    assert.deepEqual(p1.map((q) => q.type), ['single_choice', 'single_choice', 'single_choice', 'single_choice']);
    assert.deepEqual(p1.map((q) => key(q)), TEXT_PDF_KEY.mc.map((c) => ({ choice: c })));
    assert.deepEqual(p1.map((q) => q.score), [0.25, 0.25, 0.25, 0.25]);
    assert.deepEqual(p2.map((q) => q.type), ['true_false', 'true_false']);
    assert.deepEqual(p2.map((q) => key(q)), TEXT_PDF_KEY.tf.map((v) => ({ values: v })));
    assert.deepEqual(p3.map((q) => q.type), ['short_answer', 'short_answer']);
    assert.deepEqual(p3.map((q) => key(q)), TEXT_PDF_KEY.short.map((t) => ({ text: t })));
    // số câu đánh lại từ 1 ở mỗi phần nhưng nhãn hiển thị phân biệt được
    assert.deepEqual(exam.questions.map((q) => q.number), [1, 2, 3, 4, 1, 2, 1, 2]);
    assert.ok(new Set(exam.questions.map((q) => q.section)).size === 3);
    // hình của câu 3 nằm trong nội dung câu 3 và lấy được qua API
    const q3 = p1[2];
    const ids = collectMediaIds(q3.content);
    assert.equal(ids.length, 1, q3.content);
    const img = await admin.get(`/api/media/${ids[0]}`);
    assert.equal(img.status, 200);
    assert.match(img.headers.get('content-type') ?? '', /image\/(png|jpeg)/);
    // các phương án của câu 3 nằm trên hai dòng vẫn tách đủ
    assert.equal((q3.options as { choices: unknown[] }).choices.length, 4);
    // trang gốc được lưu để quản trị viên đối chiếu / cắt hình
    assert.ok(exam.sourcePages.length >= 2);
    // đáp án đọc từ file -> chưa được xác nhận
    assert.ok(exam.questions.every((q) => q.answerKey.verifiedAt === null && q.answerKey.source === 'parsed'));
});

test('2. PDF scan (chỉ có ảnh): chạy OCR, tách câu và đáp án, đánh dấu nội dung từ OCR cần kiểm tra', { timeout: 120_000 }, async () => {
    const { job, exam } = await importFiles({ exam: [await makeScanPdf(), 'de-scan.pdf'] });
    assert.equal(job.summary?.ocrPages, 1);
    assert.equal(exam.questions.length, 2);
    assert.deepEqual(exam.questions.map((q) => key(q)), SCAN_KEY.map((c) => ({ choice: c })));
    for (const q of exam.questions) {
        assert.equal(q.type, 'single_choice');
        assert.equal((q.options as { choices: unknown[] }).choices.length, 4);
        // mọi câu lấy từ OCR đều phải được rà lại trước khi xuất bản
        assert.ok(codes(q).includes('ocr_uncertain'), JSON.stringify(q.issues));
    }
    assert.match(exam.questions[0].content, /Thủ đô/);
    assert.match(exam.questions[1].content, /tuần/);
});

test('3. DOCX: đánh số tự động của Word, công thức Word -> LaTeX, ảnh trong câu, câu ghép hợp, bảng đáp án', { timeout: 60_000 }, async () => {
    const { exam } = await importFiles({ exam: [await makeDocx(), 'de-word.docx'] });
    assert.equal(exam.questions.length, 5);
    assert.equal(exam.durationSeconds, 45 * 60);
    const [q1, q2, q3, q4, q5] = exam.questions;
    assert.match(q1.content, /\\frac\{1\}\{2\}/);
    assert.deepEqual((q1.options as { choices: { key: string; content: string }[] }).choices.map((c) => c.key), ['A', 'B', 'C', 'D']);
    assert.match((q1.options as { choices: { content: string }[] }).choices[3].content, /\\sqrt\{2\}/);
    assert.match(q2.content, /\\int/);
    assert.equal(collectMediaIds(q3.content).length, 1);
    assert.equal(q4.type, 'matching');
    assert.equal(q5.type, 'short_answer');
    assert.deepEqual(key(q1), { choice: DOCX_KEY.q1 });
    assert.deepEqual(key(q2), { choice: DOCX_KEY.q2 });
    assert.deepEqual(key(q3), { choice: DOCX_KEY.q3 });
    assert.deepEqual(key(q4), { pairs: DOCX_KEY.q4 });
    assert.deepEqual(key(q5), { text: DOCX_KEY.q5 });
    assert.deepEqual(exam.questions.map((q) => q.score), [0.5, 0.5, 0.5, 1, 1]);
    // lời giải ghi kèm câu 1 được tách thành lời giải, không lẫn vào nội dung
    assert.match(q1.explanation, /Chọn B|=1/);
    assert.doesNotMatch(q1.content, /Lời giải/);
});

test('4. TXT + file đáp án riêng: khớp theo số câu; câu không có đáp án bị gắn cờ, không đoán', { timeout: 30_000 }, async () => {
    const { job, exam } = await importFiles({
        exam: [Buffer.from(TXT_EXAM, 'utf8'), 'de-luyen-tap.txt'],
        answer: [Buffer.from(TXT_ANSWERS, 'utf8'), 'dap-an.txt']
    });
    assert.equal(exam.questions.length, 5);
    assert.equal(job.summary?.answeredCount, 4);
    assert.deepEqual(exam.questions.slice(0, 3).map((q) => key(q)), [{ choice: 'C' }, { choice: 'B' }, { choice: 'A' }]);
    assert.equal(exam.questions[3].type, 'short_answer');
    assert.deepEqual(key(exam.questions[3]), { text: '6' });
    const q5 = exam.questions[4];
    assert.equal(key(q5), null);
    assert.ok(codes(q5).includes('missing_answer'));
    assert.equal(exam.questions[1].content.includes('$\\sqrt{16}$'), true);
    // file đề không ghi điểm -> cờ thiếu điểm, không tự chia đều
    assert.ok(exam.questions.every((q) => q.score === null && codes(q).includes('missing_score')));
    // file gốc lưu trong CSDL (không ghi ra ổ đĩa máy chủ) và tải lại được nguyên vẹn; mỗi lỗi chỉ báo một lần
    assert.equal(fs.existsSync(path.join(s.dir, 'uploads')), false);
    const answerFile = job.files.find((f) => f.kind === 'answer')!;
    const dl = await admin.get(`/api/admin/uploads/${answerFile.id}/download`);
    assert.equal(dl.status, 200);
    assert.equal(dl.text, TXT_ANSWERS);
    assert.ok(exam.questions.every((q) => new Set(codes(q)).size === codes(q).length));
});

test('5. Ảnh câu hỏi (PNG): OCR ra câu hỏi; không có đáp án thì để trống và gắn cờ', { timeout: 120_000 }, async () => {
    const { exam } = await importFiles({ exam: [makeQuestionPng(), 'anh-de.png'] });
    assert.equal(exam.questions.length, 2);
    for (const q of exam.questions) {
        assert.equal(key(q), null);
        assert.ok(codes(q).includes('missing_answer'));
        assert.ok(codes(q).includes('ocr_uncertain'));
    }
    assert.equal(exam.sourcePages.length, 1);
});

test('6. JSON chuẩn: nhập đủ đề, điểm, đáp án, lời giải, ảnh; cài đặt đề giữ nguyên', { timeout: 30_000 }, async () => {
    const buf = fs.readFileSync(path.join(here, 'fixtures', 'de-mau-minh-hoa.json'));
    const { exam } = await importFiles({ exam: [buf, 'de-mau.json'] });
    assert.equal(exam.questions.length, 13);
    assert.equal(exam.durationSeconds, 30 * 60);
    assert.equal(exam.examCode, 'MH-01');
    assert.equal(exam.settings.allowRetake, true);
    const total = exam.questions.reduce((t, q) => t + (q.score ?? 0), 0);
    assert.equal(Math.round(total * 100) / 100, 10);
    assert.deepEqual(exam.questions.map((q) => q.type).filter((t, i, a) => a.indexOf(t) === i), ['single_choice', 'true_false', 'matching', 'short_answer']);
    assert.ok(exam.questions.every((q) => q.answerKey.correctAnswer !== null && q.answerKey.source === 'json'));
    assert.deepEqual(exam.questions[7].answerKey.correctAnswer, { values: { a: true, b: true, c: false, d: false } });
    assert.equal(exam.questions[5].content.includes('media:'), true);
});

test('7. Từ chối file sai định dạng, file đổi đuôi, file rỗng, JSON hỏng, file quá dung lượng', { timeout: 30_000 }, async () => {
    const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(200, 1)]);
    let r = await uploadImport(admin, { exam: [exe, 'virus.exe'] });
    assert.equal(r.status, 400);
    assert.match(r.json.error.message, /không được hỗ trợ/);
    r = await uploadImport(admin, { exam: [exe, 'de-thi.pdf'] }); // đổi đuôi
    assert.equal(r.status, 400);
    assert.match(r.json.error.message, /không đúng định dạng/);
    r = await uploadImport(admin, { exam: [makeQuestionPng(), 'de.docx'] });
    assert.equal(r.status, 400);
    r = await uploadImport(admin, { exam: [Buffer.alloc(0), 'rong.txt'] });
    assert.equal(r.status, 400);
    r = await uploadImport(admin, { exam: [Buffer.from('{"format": "vsat-cbt/1", '), 'hong.json'] });
    assert.equal(r.status, 400);
    // file đề hợp lệ nhưng file đáp án sai -> không tạo gì cả
    const before = (await admin.get('/api/admin/imports')).json.jobs.length;
    r = await uploadImport(admin, { exam: [Buffer.from(TXT_EXAM), 'de.txt'], answer: [exe, 'dap-an.pdf'] });
    assert.equal(r.status, 400);
    assert.equal((await admin.get('/api/admin/imports')).json.jobs.length, before);

    // giới hạn dung lượng: máy chủ riêng với giới hạn 1 MB
    const small = await bootServer({ uploadMaxBytes: 1024 * 1024 });
    try {
        const a2 = await adminClient(small);
        const big = Buffer.alloc(1024 * 1024 + 10, 0x41);
        const r2 = await uploadImport(a2, { exam: [big, 'lon.txt'] });
        assert.equal(r2.status, 413);
        assert.equal(r2.json.error.code, 'FILE_TOO_LARGE');
    } finally {
        await stopServer(small);
    }
});

test('8. Không thể xuất bản khi còn câu chưa xác nhận đáp án / thiếu điểm; sửa và xác nhận xong thì xuất bản được', { timeout: 30_000 }, async () => {
    const { exam } = await importFiles({
        exam: [Buffer.from(TXT_EXAM, 'utf8'), 'de-xuat-ban.txt'],
        answer: [Buffer.from(TXT_ANSWERS, 'utf8'), 'dap-an.txt']
    });
    assert.equal(exam.publishCheck.ok, false);
    let r = await admin.post(`/api/admin/exams/${exam.id}/publish`);
    assert.equal(r.status, 409);
    assert.ok(Array.isArray(r.json.error.details?.problems) && r.json.error.details.problems.length > 0);

    // thời gian, điểm từng câu, đáp án câu 5 do người nhập
    r = await admin.patch(`/api/admin/exams/${exam.id}`, { durationSeconds: 1800, subject: 'Toán' });
    assert.equal(r.status, 200, r.text);
    r = await admin.post(`/api/admin/exams/${exam.id}/bulk-score`, { questionIds: exam.questions.map((q) => q.id), score: 2 });
    assert.equal(r.status, 200, r.text);
    // "xác nhận tất cả" không được xác nhận câu còn thiếu đáp án
    r = await admin.post(`/api/admin/exams/${exam.id}/verify-all`, { includeWarnings: true });
    assert.equal(r.status, 200);
    let cur = (await admin.get(`/api/admin/exams/${exam.id}`)).json as AdminExam;
    assert.equal(cur.questions[4].answerKey.verifiedAt, null);
    assert.equal(cur.publishCheck.ok, false);
    // xác nhận đơn lẻ câu thiếu đáp án cũng bị từ chối
    r = await admin.post(`/api/admin/questions/${cur.questions[4].id}/verify`);
    assert.equal(r.status, 400);
    assert.match(r.json.error.message, /đáp án/i);

    r = await admin.put(`/api/admin/questions/${cur.questions[4].id}/answer-key`, { correctAnswer: { choice: 'B' } });
    assert.equal(r.status, 200, r.text);
    r = await admin.post(`/api/admin/questions/${cur.questions[4].id}/verify`);
    assert.equal(r.status, 200, r.text);
    cur = (await admin.get(`/api/admin/exams/${exam.id}`)).json as AdminExam;
    assert.equal(cur.publishCheck.ok, true, JSON.stringify(cur.publishCheck));
    assert.ok(cur.questions.every((q) => q.answerKey.verifiedBy !== null));

    // sửa đáp án sau khi đã xác nhận -> mất xác nhận -> lại bị chặn
    r = await admin.put(`/api/admin/questions/${cur.questions[0].id}/answer-key`, { correctAnswer: { choice: 'D' } });
    assert.equal(r.status, 200);
    cur = (await admin.get(`/api/admin/exams/${exam.id}`)).json as AdminExam;
    assert.equal(cur.publishCheck.ok, false);
    await admin.post(`/api/admin/questions/${cur.questions[0].id}/verify`);

    r = await admin.post(`/api/admin/exams/${exam.id}/publish`);
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.versionNo, 1);
});

test('9. Sau khi xuất bản: API công khai không chứa đáp án, lời giải hay ghi chú nội bộ', { timeout: 30_000 }, async () => {
    const buf = fs.readFileSync(path.join(here, 'fixtures', 'de-mau-minh-hoa.json'));
    const { exam } = await importFiles({ exam: [buf, 'de-mau.json'] });
    await admin.post(`/api/admin/exams/${exam.id}/verify-all`, {});
    const pub = await admin.post(`/api/admin/exams/${exam.id}/publish`);
    assert.equal(pub.status, 200, pub.text);

    const cand = await candidateClient(s, 'thisinh_import');
    const list = await cand.get('/api/exams');
    assert.ok(list.json.exams.some((e: { id: string }) => e.id === exam.id));
    const info = await cand.get(`/api/exams/${exam.id}`);
    assert.equal(info.status, 200);
    const start = await cand.post(`/api/exams/${exam.id}/attempts`);
    assert.equal(start.status, 201);
    const state = await cand.get(`/api/attempts/${start.json.attemptId}`);
    assert.equal(state.json.questions.length, 13);
    for (const text of [list.text, info.text, state.text]) {
        assert.doesNotMatch(text, /"(correctAnswer|acceptedAnswers|explanation|answerKey|parseNotes|verifiedBy|verifiedAt|gradingRule|partialCreditRule)"/);
        // lời giải của câu 10 không bị lộ
        assert.doesNotMatch(text, /u_1 \+ 9d/);
    }
    // thí sinh không gọi được API quản trị
    for (const url of [`/api/admin/exams/${exam.id}`, '/api/admin/imports', '/api/admin/exams']) assert.equal((await cand.get(url)).status, 403);
    assert.equal((await cand.post(`/api/admin/exams/${exam.id}/publish`)).status, 403);
});

test('10. Đề nháp không hiện với thí sinh; ảnh của đề nháp không truy cập được', { timeout: 30_000 }, async () => {
    const { exam } = await importFiles({ exam: [await makeTextPdf(), 'de-nhap.pdf'] });
    const cand = await candidateClient(s, 'thisinh_nhap');
    assert.ok(!(await cand.get('/api/exams')).json.exams.some((e: { id: string }) => e.id === exam.id));
    assert.equal((await cand.get(`/api/exams/${exam.id}`)).status, 404);
    assert.equal((await cand.post(`/api/exams/${exam.id}/attempts`)).status, 404);
    const mediaId = collectMediaIds(exam.questions[2].content)[0];
    assert.equal((await cand.get(`/api/media/${mediaId}`)).status, 404);
    assert.equal((await admin.get(`/api/media/${mediaId}`)).status, 200);
});
