// FileUploadService + DocumentParserService + điều phối nhập đề:
// tải file -> kiểm tra loại/dung lượng thật (theo nội dung, không tin phần mở rộng) -> lưu ngoài thư mục web
// -> trích xuất (PDF/DOCX/DOC/TXT/JSON/ảnh + OCR) -> nhận diện câu hỏi -> đọc đáp án & lời giải -> ghép
// -> tạo đề NHÁP để quản trị viên kiểm tra và xác nhận. Không bao giờ tự xuất bản.
import fs from 'node:fs';
import path from 'node:path';
import type { Db } from '../db/index.ts';
import type { Config } from '../config.ts';
import type { AnswerValue, ImportJobView, Issue, QuestionType, User } from '../../shared/types.ts';
import { badRequest, newId, notFound, parseJson, sha256 } from '../lib/util.ts';
import type { ExtractedDoc, ExtractedImage, ProgressFn } from '../parsing/types.ts';
import { extractPdf } from '../parsing/pdf.ts';
import { extractDocx } from '../parsing/docx.ts';
import { decodeText, extractDoc, extractImage, extractTxt } from '../parsing/simple.ts';
import { parseAnswerJson, parseExamJson } from '../parsing/exam-json.ts';
import { draftToContent, draftToOptions, extractQuestions, type DraftQuestion } from '../parsing/extract-questions.ts';
import { matchEntries, parseAnswerLines, type AnswerEntry, type ExplanationEntry } from '../parsing/extract-answers.ts';
import { interpretAnswer } from '../parsing/patterns.ts';
import type { OcrService } from '../parsing/ocr.ts';
import { createExam, insertQuestion } from './exams.ts';
import { convertVectorImages, normalizeImage, storeMedia } from './media.ts';
import { audit } from './audit.ts';

export type FileKind = 'pdf' | 'docx' | 'doc' | 'txt' | 'json' | 'image';
import { UNSUPPORTED_MARK } from '../../shared/types.ts';
export { UNSUPPORTED_MARK };

const EXT_KIND: Record<string, FileKind> = {
    pdf: 'pdf',
    docx: 'docx',
    doc: 'doc',
    txt: 'txt',
    md: 'txt',
    tex: 'txt',
    json: 'json',
    png: 'image',
    jpg: 'image',
    jpeg: 'image',
    webp: 'image'
};

/** Xác định loại file theo nội dung thật; từ chối nếu phần mở rộng không khớp nội dung */
export async function detectKind(buf: Buffer, name: string): Promise<{ kind: FileKind; mime: string; ext: string }> {
    const ext = (path.extname(name).slice(1) || '').toLowerCase();
    const expected = EXT_KIND[ext];
    if (!expected) throw badRequest(`Định dạng ".${ext || '?'}" không được hỗ trợ. Chấp nhận: PDF, DOCX, DOC, TXT, JSON, PNG, JPG, JPEG, WEBP.`);
    if (!buf.length) throw badRequest(`File "${name}" rỗng.`);
    const { fileTypeFromBuffer } = await import('file-type');
    const ft = await fileTypeFromBuffer(buf);
    const fail = () => badRequest(`Nội dung file "${name}" không đúng định dạng .${ext} (có thể file bị hỏng hoặc bị đổi đuôi).`);
    switch (expected) {
        case 'pdf':
            if (ft?.ext !== 'pdf') throw fail();
            return { kind: 'pdf', mime: 'application/pdf', ext };
        case 'docx':
            if (ft?.ext !== 'docx' && ft?.ext !== 'zip') throw fail();
            return { kind: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext };
        case 'doc':
            if (ft?.ext !== 'cfb') throw fail();
            return { kind: 'doc', mime: 'application/msword', ext };
        case 'image':
            if (!ft || !['png', 'jpg', 'webp'].includes(ft.ext)) throw fail();
            return { kind: 'image', mime: ft.mime, ext };
        case 'txt':
        case 'json': {
            if (ft && !['xml'].includes(ft.ext)) throw fail();
            const text = decodeText(buf);
            if (text.includes('\u0000')) throw fail();
            if (expected === 'json') {
                try {
                    JSON.parse(text);
                } catch {
                    throw badRequest(`File "${name}" không phải JSON hợp lệ.`);
                }
            }
            return { kind: expected, mime: expected === 'json' ? 'application/json' : 'text/plain', ext };
        }
    }
}

export interface IncomingFile {
    originalname: string;
    buffer: Buffer;
    size: number;
}

// ---------- Hàng đợi xử lý (tuần tự, trong tiến trình máy chủ) ----------
export class ImportQueue {
    private chain: Promise<void> = Promise.resolve();
    private db: Db;
    private cfg: Config;
    private ocr: OcrService;
    constructor(db: Db, cfg: Config, ocr: OcrService) {
        this.db = db;
        this.cfg = cfg;
        this.ocr = ocr;
    }
    enqueue(jobId: string) {
        this.chain = this.chain.then(() => processJob(this.db, this.cfg, this.ocr, jobId).catch((err) => console.error('[import]', jobId, err)));
        return this.chain;
    }
    /** Sau khi máy chủ khởi động lại: chạy lại các việc dang dở */
    async resume() {
        const rows = await this.db.all<{ id: string }>("SELECT id FROM import_jobs WHERE status IN ('queued','processing') ORDER BY created_at");
        for (const r of rows) {
            await this.db.run("UPDATE import_jobs SET status = 'queued', progress = 0, step = 'Chờ xử lý lại sau khi máy chủ khởi động' WHERE id = ?", [r.id]);
            void this.enqueue(r.id);
        }
    }
    idle() {
        return this.chain;
    }
}

export async function createImportJob(
    db: Db,
    cfg: Config,
    actor: User,
    files: { exam?: IncomingFile; answer?: IncomingFile; solution?: IncomingFile },
    ip?: string
): Promise<string> {
    if (!files.exam) throw badRequest('Cần chọn file đề thi.');
    const list: { kind: 'exam' | 'answer' | 'solution'; file: IncomingFile }[] = [{ kind: 'exam', file: files.exam }];
    if (files.answer) list.push({ kind: 'answer', file: files.answer });
    if (files.solution) list.push({ kind: 'solution', file: files.solution });
    const detected = [];
    for (const f of list) {
        if (f.file.size > cfg.uploadMaxBytes) throw badRequest(`File "${f.file.originalname}" vượt quá ${Math.round(cfg.uploadMaxBytes / 1048576)} MB.`);
        detected.push({ ...f, info: await detectKind(f.file.buffer, f.file.originalname) });
    }
    const jobId = newId();
    const now = Date.now();
    await db.run("INSERT INTO import_jobs (id, status, progress, step, created_by, created_at) VALUES (?, 'queued', 0, 'Đang chờ xử lý', ?, ?)", [jobId, actor.id, now]);
    for (const d of detected) {
        const id = newId();
        // nội dung file lưu trong CSDL (cột data), không ghi ra thư mục nào trên máy chủ
        await db.run(
            'INSERT INTO uploads (id, import_job_id, kind, original_name, stored_path, mime, ext, size, sha256, uploaded_by, created_at, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [id, jobId, d.kind, d.file.originalname.slice(0, 255), id, d.info.mime, d.info.ext, d.file.size, sha256(d.file.buffer), actor.id, now, d.file.buffer]
        );
    }
    await audit(db, actor, 'import.upload', { type: 'import', id: jobId }, { files: detected.map((d) => ({ kind: d.kind, name: d.file.originalname, size: d.file.size })) }, ip);
    return jobId;
}

const UPLOAD_COLUMNS = 'id, kind, original_name, stored_path, mime, ext, size';

/** Nội dung file gốc: trong CSDL, hoặc (file tải lên trước khi có cột data) trong DATA_DIR/uploads */
export async function readUploadData(db: Db, cfg: Config, id: string): Promise<Buffer | null> {
    const row = await db.get<{ data: Uint8Array | null; stored_path: string }>('SELECT data, stored_path FROM uploads WHERE id = ?', [id]);
    if (!row) return null;
    if (row.data) return Buffer.from(row.data);
    const file = path.join(cfg.dataDir, 'uploads', path.basename(row.stored_path));
    return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

interface UploadRow {
    id: string;
    kind: 'exam' | 'answer' | 'solution';
    original_name: string;
    stored_path: string;
    mime: string;
    ext: string;
    size: number;
}

export async function getImportJob(db: Db, id: string): Promise<ImportJobView> {
    const j = await db.get<{
        id: string;
        status: ImportJobView['status'];
        progress: number;
        step: string;
        log_json: string;
        exam_id: string | null;
        summary_json: string | null;
        error: string | null;
        created_at: number;
        finished_at: number | null;
    }>('SELECT * FROM import_jobs WHERE id = ?', [id]);
    if (!j) throw notFound('Không tìm thấy lượt nhập file.');
    const ups = await db.all<UploadRow>(`SELECT ${UPLOAD_COLUMNS} FROM uploads WHERE import_job_id = ? ORDER BY created_at`, [id]);
    return {
        id: j.id,
        status: j.status,
        progress: j.progress,
        step: j.step,
        log: parseJson(j.log_json, []),
        examId: j.exam_id,
        files: ups.map((u) => ({ id: u.id, kind: u.kind, name: u.original_name, size: u.size, mime: u.mime })),
        summary: parseJson(j.summary_json, null),
        createdAt: j.created_at,
        finishedAt: j.finished_at,
        error: j.error
    };
}

export async function listImportJobs(db: Db): Promise<ImportJobView[]> {
    const ids = await db.all<{ id: string }>('SELECT id FROM import_jobs ORDER BY created_at DESC LIMIT 30');
    return Promise.all(ids.map((r) => getImportJob(db, r.id)));
}

async function extractFile(kind: FileKind, buf: Buffer, ocr: OcrService, onProgress: ProgressFn): Promise<ExtractedDoc> {
    switch (kind) {
        case 'pdf':
            return extractPdf(buf, { ocr, onProgress });
        case 'docx':
            return extractDocx(buf);
        case 'doc':
            return extractDoc(buf);
        case 'txt':
            return extractTxt(buf);
        case 'image':
            onProgress(0.2, 'OCR ảnh');
            return extractImage(buf, ocr);
        case 'json':
            return { lines: [], images: [], pages: [], warnings: [], ocrPages: 0 };
    }
}

function kindOf(u: UploadRow): FileKind {
    return EXT_KIND[u.ext] ?? 'txt';
}

export async function processJob(db: Db, cfg: Config, ocr: OcrService, jobId: string): Promise<void> {
    const log: ImportJobView['log'] = [];
    let lastWrite = 0;
    const save = async (progress: number, step: string, force = false) => {
        const now = Date.now();
        if (!force && now - lastWrite < 400) return;
        lastWrite = now;
        await db.run('UPDATE import_jobs SET progress = ?, step = ?, log_json = ? WHERE id = ?', [Math.round(progress), step, JSON.stringify(log), jobId]);
    };
    const info = (message: string, level: 'info' | 'warn' | 'error' = 'info') => log.push({ at: Date.now(), level, message });

    const job = await db.get<{ created_by: string }>('SELECT created_by FROM import_jobs WHERE id = ?', [jobId]);
    if (!job) return;
    const actor = await db.get<{ id: string; username: string; display_name: string; role: 'admin' }>('SELECT id, username, display_name, role FROM users WHERE id = ?', [job.created_by]);
    const user: User = actor ? { id: actor.id, username: actor.username, displayName: actor.display_name, role: actor.role } : { id: job.created_by, username: '?', displayName: '?', role: 'admin' };
    await db.run("UPDATE import_jobs SET status = 'processing', started_at = ?, error = NULL WHERE id = ?", [Date.now(), jobId]);

    try {
        const ups = await db.all<UploadRow>(`SELECT ${UPLOAD_COLUMNS} FROM uploads WHERE import_job_id = ? ORDER BY created_at`, [jobId]);
        const readUpload = async (u: UploadRow) => {
            const data = await readUploadData(db, cfg, u.id);
            if (!data) throw new Error(`Không còn file gốc "${u.original_name}" trên máy chủ. Hãy tải lên lại.`);
            return data;
        };
        const examUp = ups.find((u) => u.kind === 'exam');
        if (!examUp) throw new Error('Thiếu file đề thi.');
        const answerUp = ups.find((u) => u.kind === 'answer');
        const solutionUp = ups.find((u) => u.kind === 'solution');

        // ---- JSON: đề có cấu trúc ----
        if (kindOf(examUp) === 'json') {
            info(`Đọc file JSON "${examUp.original_name}"`);
            await save(20, 'Đọc JSON', true);
            const parsed = parseExamJson(decodeText(await readUpload(examUp)));
            parsed.warnings.forEach((w) => info(w, 'warn'));
            const examId = await createExam(db, user, {
                title: parsed.meta.title || path.basename(examUp.original_name, path.extname(examUp.original_name)),
                subject: parsed.meta.subject ?? '',
                examCode: parsed.meta.examCode,
                description: parsed.meta.description,
                durationSeconds: parsed.meta.durationSeconds ?? 0,
                settings: parsed.meta.settings,
                sourceImportId: jobId
            });
            const mediaIds = new Map<string, string>();
            for (const [k, dataUrl] of parsed.media) {
                try {
                    const img = await normalizeImage(Buffer.from(dataUrl.split(',')[1] ?? '', 'base64'));
                    mediaIds.set(k, await storeMedia(db, { examId, kind: 'image', data: img.data, mime: img.mime, width: img.width, height: img.height, createdBy: user.id }));
                } catch {
                    info(`Ảnh "${k}" trong JSON không hợp lệ, đã bỏ qua.`, 'warn');
                }
            }
            const remap = (t: string) => t.replace(/\(media:([A-Za-z0-9_-]+)\)/g, (m, k: string) => (mediaIds.has(k) ? `(media:${mediaIds.get(k)})` : m));
            let answered = 0;
            for (let i = 0; i < parsed.questions.length; i++) {
                const q = parsed.questions[i];
                if (q.correctAnswer) answered++;
                const opts = JSON.parse(remap(JSON.stringify(q.options)));
                await insertQuestion(
                    db,
                    examId,
                    { number: q.number, section: q.section, type: q.type, content: remap(q.content), options: opts, score: q.score, topic: q.topic, explanation: remap(q.explanation), parseNotes: q.notes },
                    { correctAnswer: q.correctAnswer, acceptedAnswers: q.acceptedAnswers, gradingRule: q.gradingRule, partialCreditRule: q.partialCreditRule, source: 'json' },
                    i
                );
            }
            info(`Đã nhập ${parsed.questions.length} câu, ${answered} câu có đáp án.`);
            await finish(db, jobId, examId, log, { questionCount: parsed.questions.length, answeredCount: answered, warningCount: parsed.questions.reduce((n, q) => n + q.notes.length, 0), errorCount: parsed.questions.length - answered, ocrPages: 0 });
            await audit(db, user, 'import.done', { type: 'import', id: jobId }, { examId, questions: parsed.questions.length });
            return;
        }

        // ---- 1. Trích xuất ----
        const hasExtra = !!(answerUp || solutionUp);
        info(`Trích xuất nội dung "${examUp.original_name}" (${kindOf(examUp).toUpperCase()})`);
        await save(2, 'Trích xuất nội dung file đề', true);
        const examDoc = await extractFile(kindOf(examUp), await readUpload(examUp), ocr, (f, step) => void save(2 + f * (hasExtra ? 55 : 68), step));
        examDoc.warnings.forEach((w) => info(w, 'warn'));
        if (examDoc.ocrPages) info(`Đã OCR ${examDoc.ocrPages} trang/ảnh.`);
        if (!examDoc.lines.length) info('Không trích xuất được dòng văn bản nào từ file đề.', 'error');

        // ---- 2. Nhận diện câu hỏi ----
        await save(72, 'Nhận diện câu hỏi', true);
        const ex = extractQuestions(examDoc.lines);
        ex.warnings.forEach((w) => info(w, 'warn'));
        info(`Nhận diện được ${ex.questions.length} câu hỏi${ex.sections.length ? ` trong ${ex.sections.length} phần` : ''}.`);

        // ---- 3. Đáp án & lời giải ----
        let keyEntries: AnswerEntry[] = [];
        let explanations: ExplanationEntry[] = [];
        let answerSource = '';
        const otherDocs: ExtractedDoc[] = [];
        const docSources: { doc: ExtractedDoc; up: UploadRow }[] = [{ doc: examDoc, up: examUp }];
        if (answerUp) {
            await save(74, 'Đọc file đáp án', true);
            info(`Đọc file đáp án "${answerUp.original_name}"`);
            if (kindOf(answerUp) === 'json') {
                keyEntries = parseAnswerJson(decodeText(await readUpload(answerUp))).map((e) => ({ ...e, origin: 'key' as const }));
            } else {
                const d = await extractFile(kindOf(answerUp), await readUpload(answerUp), ocr, (f, step) => void save(74 + f * 8, `Đáp án: ${step}`));
                d.warnings.filter((w) => !w.startsWith('PDF: hình vẽ')).forEach((w) => info(`File đáp án: ${w}`, 'warn'));
                otherDocs.push(d);
                docSources.push({ doc: d, up: answerUp });
                const ap = parseAnswerLines(d.lines, 'key');
                keyEntries = ap.entries;
                explanations.push(...ap.explanations);
                ap.duplicates.forEach((x) => info(`Đáp án bị lặp, khác nhau: ${x}`, 'warn'));
                if (d.lines.some((l) => l.origin === 'ocr')) info('Đáp án đọc bằng OCR: cần đối chiếu kỹ.', 'warn');
            }
            answerSource = 'file đáp án riêng';
        } else if (ex.answerLines.length) {
            const ap = parseAnswerLines(ex.answerLines, 'key');
            keyEntries = ap.entries;
            explanations.push(...ap.explanations);
            ap.duplicates.forEach((x) => info(`Đáp án bị lặp, khác nhau: ${x}`, 'warn'));
            answerSource = 'phần đáp án cuối file đề';
        }
        if (solutionUp) {
            await save(83, 'Đọc file lời giải', true);
            info(`Đọc file lời giải "${solutionUp.original_name}"`);
            const d = await extractFile(kindOf(solutionUp), await readUpload(solutionUp), ocr, () => {});
            otherDocs.push(d);
            docSources.push({ doc: d, up: solutionUp });
            const sp = parseAnswerLines(d.lines, 'solution');
            explanations.push(...sp.explanations);
            // đáp án rút ra từ lời giải chỉ dùng khi chưa có đáp án từ bảng
            keyEntries.push(...sp.entries.map((e) => ({ ...e, origin: 'solution' as const })));
        }
        if (answerSource) info(`Đọc được ${keyEntries.filter((e) => e.origin === 'key').length} đáp án từ ${answerSource}.`);

        // ---- 4. Ghép đáp án với câu hỏi ----
        await save(86, 'Ghép đáp án với câu hỏi', true);
        const targets = ex.questions.map((q) => ({ sectionIndex: q.sectionIndex, number: q.number }));
        const keyOnly = keyEntries.filter((e) => e.origin === 'key');
        const solOnly = keyEntries.filter((e) => e.origin === 'solution');
        const km = matchEntries(keyOnly, targets, ex.sections.length);
        const sm = matchEntries(solOnly, targets, ex.sections.length);
        const em = matchEntries(explanations, targets, ex.sections.length);
        if (km.ambiguous && keyOnly.length) info('Số câu trùng giữa các phần nhưng đáp án không chia phần: đã ghép theo thứ tự — kiểm tra kỹ.', 'warn');
        km.index.forEach((qi, i) => {
            if (qi < 0) info(`Đáp án "Câu ${keyOnly[i].number}: ${keyOnly[i].raw}" không có câu hỏi tương ứng.`, 'warn');
        });
        const keyFor = new Map<number, string>();
        km.index.forEach((qi, i) => qi >= 0 && !keyFor.has(qi) && keyFor.set(qi, keyOnly[i].raw));
        const solFor = new Map<number, string>();
        sm.index.forEach((qi, i) => qi >= 0 && !solFor.has(qi) && solFor.set(qi, solOnly[i].raw));
        const explFor = new Map<number, string>();
        em.index.forEach((qi, i) => qi >= 0 && !explFor.has(qi) && explFor.set(qi, explanations[i].text));

        // ---- 5. Lưu ảnh, tạo đề nháp ----
        await save(90, 'Tạo đề nháp', true);
        const examId = await createExam(db, user, {
            title: ex.meta.title || path.basename(examUp.original_name, path.extname(examUp.original_name)),
            subject: ex.meta.subject ?? '',
            examCode: ex.meta.examCode,
            durationSeconds: ex.meta.durationSeconds ?? 0,
            sourceImportId: jobId
        });
        if (!ex.meta.durationSeconds) info('Không tìm thấy thời gian làm bài trong file: cần đặt trong phần Cài đặt đề.', 'warn');
        const mediaMap = await storeImages(db, examId, user, [examDoc, ...otherDocs], info);
        const fixMedia = (t: string) =>
            t.replace(/!\[[^\]]*\]\(media:([A-Za-z0-9_-]{6,64})\)/g, (m, id: string) => {
                const r = mediaMap.get(id);
                if (!r) return m;
                return r === 'unsupported' ? `${UNSUPPORTED_MARK}` : m.replace(id, r);
            });
        for (const { doc, up } of docSources) {
            for (const pg of doc.pages)
                await storeMedia(db, { examId, kind: 'source_page', data: pg.png, mime: 'image/jpeg', width: pg.width, height: pg.height, uploadId: up.id, page: pg.page, createdBy: user.id });
        }

        let answered = 0;
        let warningCount = 0;
        let errorCount = 0;
        for (let i = 0; i < ex.questions.length; i++) {
            const dq = ex.questions[i];
            const options = draftToOptions(dq);
            const fixedOptions = JSON.parse(JSON.stringify(options), (k, v) => (k === 'content' && typeof v === 'string' ? fixMedia(v) : v));
            const notes: Issue[] = [...dq.notes];
            const resolved = resolveAnswer(dq, fixedOptions, keyFor.get(i), dq.inlineAnswer, solFor.get(i) ?? dq.solutionAnswer, notes, km.ambiguous);
            if (resolved.value) answered++;
            const content = fixMedia(draftToContent(dq));
            const explanation = fixMedia(dq.solution.length ? dq.solution.join('\n') : (explFor.get(i) ?? ''));
            if (content.includes(UNSUPPORTED_MARK) || JSON.stringify(fixedOptions).includes(UNSUPPORTED_MARK))
                notes.push({ code: 'unsupported_media', severity: 'warning', message: `Có công thức/ảnh định dạng WMF/EMF không hiển thị được trên web (đánh dấu ${UNSUPPORTED_MARK}): nhập lại bằng LaTeX hoặc tải ảnh thay thế.` });
            if (dq.score === null) notes.push({ code: 'missing_score', severity: 'warning', message: 'Đề không ghi điểm cho câu này: cần đặt điểm.' });
            warningCount += notes.filter((n) => n.severity === 'warning').length;
            if (!resolved.value) errorCount++;
            await insertQuestion(
                db,
                examId,
                { number: dq.number, label: dq.label, section: dq.section, type: dq.type, content, options: fixedOptions, score: dq.score, explanation, parseNotes: notes },
                resolved.value ? { correctAnswer: resolved.value, acceptedAnswers: resolved.accepted, source: resolved.source } : null,
                i
            );
        }
        info(`Đã tạo đề nháp: ${ex.questions.length} câu, ${answered} câu có đáp án, ${ex.questions.length - answered} câu chưa có đáp án.`);
        await finish(db, jobId, examId, log, { questionCount: ex.questions.length, answeredCount: answered, warningCount, errorCount, ocrPages: examDoc.ocrPages + otherDocs.reduce((n, d) => n + d.ocrPages, 0) });
        await audit(db, user, 'import.done', { type: 'import', id: jobId }, { examId, questions: ex.questions.length, answered });
    } catch (err) {
        const msg = (err as Error)?.message || String(err);
        info(`Lỗi: ${msg}`, 'error');
        await db.run("UPDATE import_jobs SET status = 'failed', error = ?, log_json = ?, finished_at = ?, step = 'Thất bại' WHERE id = ?", [msg, JSON.stringify(log), Date.now(), jobId]);
        await audit(db, user, 'import.failed', { type: 'import', id: jobId }, { error: msg });
    }
}

async function finish(db: Db, jobId: string, examId: string, log: ImportJobView['log'], summary: NonNullable<ImportJobView['summary']>) {
    await db.run("UPDATE import_jobs SET status = 'done', progress = 100, step = 'Hoàn tất', exam_id = ?, summary_json = ?, log_json = ?, finished_at = ? WHERE id = ?", [
        examId,
        JSON.stringify(summary),
        JSON.stringify(log),
        Date.now(),
        jobId
    ]);
}

async function storeImages(db: Db, examId: string, user: User, docs: ExtractedDoc[], info: (m: string, l?: 'info' | 'warn' | 'error') => void): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    const all: ExtractedImage[] = docs.flatMap((d) => d.images);
    const vector = all.filter((i) => i.unsupported && /wmf|emf/.test(i.mime));
    if (vector.length) {
        const converted = await convertVectorImages(vector.map((v) => ({ key: v.tempId, data: v.data, ext: v.mime.includes('emf') ? 'emf' : 'wmf' })));
        for (const v of vector) {
            const png = converted.get(v.tempId);
            if (png) {
                v.data = png;
                v.mime = 'image/png';
                v.unsupported = undefined;
            }
        }
        if (converted.size) info(`Đã chuyển ${converted.size}/${vector.length} ảnh WMF/EMF (công thức MathType) sang PNG bằng LibreOffice.`);
        else info(`Có ${vector.length} ảnh WMF/EMF (thường là công thức MathType) không chuyển được: máy chủ chưa có LibreOffice. Các vị trí này được đánh dấu ${UNSUPPORTED_MARK}.`, 'warn');
    }
    for (const img of all) {
        if (img.unsupported) {
            map.set(img.tempId, 'unsupported');
            continue;
        }
        try {
            const n = await normalizeImage(img.data);
            map.set(img.tempId, await storeMedia(db, { examId, kind: 'image', data: n.data, mime: n.mime, width: n.width, height: n.height, createdBy: user.id }));
        } catch {
            map.set(img.tempId, 'unsupported');
        }
    }
    return map;
}

function resolveAnswer(
    dq: DraftQuestion,
    options: ReturnType<typeof draftToOptions>,
    fromKey: string | undefined,
    inline: string | null,
    fromSolution: string | null,
    notes: Issue[],
    ambiguous: boolean
): { value: AnswerValue | null; accepted: string[]; source: 'parsed' | 'solution' } {
    const tryRaw = (raw: string | null | undefined) => (raw ? interpretAnswer(dq.type as QuestionType, options, raw) : null);
    const k = tryRaw(fromKey);
    const il = tryRaw(inline);
    const so = tryRaw(fromSolution);
    const ok = (r: ReturnType<typeof tryRaw>) => (r && !('error' in r) ? r : null);
    const same = (a: ReturnType<typeof ok>, b: ReturnType<typeof ok>) => !!a && !!b && JSON.stringify(a.value) === JSON.stringify(b.value);
    let chosen = ok(k) ?? ok(il);
    let source: 'parsed' | 'solution' = 'parsed';
    if (k && 'error' in k) notes.push({ code: 'answer_invalid', severity: 'warning', message: `Đáp án đọc được "${fromKey}" không hợp lệ: ${k.error}.` });
    if (il && 'error' in il && !ok(k)) notes.push({ code: 'answer_invalid', severity: 'warning', message: `Đáp án ghi kèm câu "${inline}" không hợp lệ: ${il.error}.` });
    if (ok(k) && ok(il) && !same(ok(k), ok(il)))
        notes.push({ code: 'answer_conflict', severity: 'warning', message: `Bảng đáp án ghi "${fromKey}" nhưng đáp án ghi kèm câu là "${inline}": đang dùng bảng đáp án.` });
    if (!chosen && ok(so)) {
        chosen = ok(so);
        source = 'solution';
        notes.push({ code: 'answer_from_solution', severity: 'warning', message: `Đáp án lấy từ lời giải ("${fromSolution}"): xác nhận lại.` });
    } else if (chosen && ok(so) && !same(chosen, ok(so)))
        notes.push({ code: 'answer_conflict', severity: 'warning', message: `Lời giải kết luận "${fromSolution}" khác với đáp án "${fromKey ?? inline}": kiểm tra lại.` });
    if (chosen && ambiguous && fromKey) notes.push({ code: 'answer_conflict', severity: 'warning', message: 'Đáp án được ghép theo thứ tự câu (số câu bị trùng giữa các phần): có thể ghép nhầm số câu.' });
    if (!chosen) notes.push({ code: 'missing_answer', severity: 'warning', message: 'Không tìm thấy đáp án trong tài liệu: cần nhập đáp án chuẩn.' });
    return { value: chosen?.value ?? null, accepted: chosen?.accepted ?? [], source };
}
