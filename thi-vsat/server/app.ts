import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import type { Db } from './db/index.ts';
import type { Config } from './config.ts';
import type { User } from '../shared/types.ts';
import { badRequest, forbidden, HttpError, notFound, parseJson } from './lib/util.ts';
import * as auth from './services/auth.ts';
import * as exams from './services/exams.ts';
import * as attempts from './services/attempts.ts';
import * as imports from './services/imports.ts';
import { canAccessMedia, getMedia, normalizeImage, storeMedia, findSoffice } from './services/media.ts';
import { audit } from './services/audit.ts';
import type { OcrService } from './parsing/ocr.ts';

declare global {
    // eslint-disable-next-line @typescript-eslint/no-namespace
    namespace Express {
        interface Request {
            user?: User | null;
            sessionToken?: string;
        }
    }
}

export const SESSION_COOKIE = 'vsat_sid';
export const CSRF_HEADER = 'x-requested-with';
export const CSRF_VALUE = 'vsat-cbt';

export interface AppDeps {
    db: Db;
    cfg: Config;
    ocr: OcrService;
    queue: imports.ImportQueue;
}

function parseCookies(header: string | undefined): Record<string, string> {
    const out: Record<string, string> = {};
    if (!header) return out;
    for (const part of header.split(';')) {
        const i = part.indexOf('=');
        if (i < 0) continue;
        const k = part.slice(0, i).trim();
        try {
            out[k] = decodeURIComponent(part.slice(i + 1).trim());
        } catch {
            /* bỏ qua cookie hỏng */
        }
    }
    return out;
}

const requireUser = (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, 'UNAUTHENTICATED', 'Bạn cần đăng nhập.'));
    next();
};
const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, 'UNAUTHENTICATED', 'Bạn cần đăng nhập.'));
    if (req.user.role !== 'admin') return next(forbidden('Chỉ quản trị viên mới truy cập được.'));
    next();
};

const p = (req: Request, name: string) => String(req.params[name] ?? '');
const q = (req: Request, name: string) => (typeof req.query[name] === 'string' ? (req.query[name] as string) : undefined);

export function createApp({ db, cfg, ocr, queue }: AppDeps) {
    const app = express();
    app.disable('x-powered-by');
    if (cfg.trustProxy) app.set('trust proxy', 1);

    app.use(
        helmet({
            contentSecurityPolicy: {
                useDefaults: true,
                directives: {
                    'default-src': ["'self'"],
                    'script-src': ["'self'"],
                    'style-src': ["'self'", "'unsafe-inline'"],
                    'img-src': ["'self'", 'data:', 'blob:'],
                    'font-src': ["'self'", 'data:'],
                    'connect-src': ["'self'"],
                    'frame-ancestors': ["'none'"],
                    'object-src': ["'none'"],
                    'upgrade-insecure-requests': cfg.cookieSecure ? [] : null
                }
            },
            crossOriginEmbedderPolicy: false
        })
    );
    app.use(express.json({ limit: '2mb' }));

    // xác thực: gắn người dùng vào request
    app.use(async (req, _res, next) => {
        try {
            const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
            req.sessionToken = token;
            req.user = await auth.getSessionUser(db, token);
            next();
        } catch (e) {
            next(e);
        }
    });

    // chống CSRF: mọi yêu cầu thay đổi dữ liệu phải có header riêng (trình duyệt không cho trang khác tự gắn)
    // và nếu có Origin thì phải cùng nguồn
    app.use('/api', (req, _res, next) => {
        if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
        if (req.headers[CSRF_HEADER] !== CSRF_VALUE) return next(forbidden('Yêu cầu không hợp lệ (thiếu xác thực nguồn gửi).'));
        const origin = req.headers.origin;
        if (origin) {
            try {
                if (new URL(origin).host !== req.headers.host) return next(forbidden('Yêu cầu từ nguồn khác bị từ chối.'));
            } catch {
                return next(forbidden('Yêu cầu không hợp lệ.'));
            }
        }
        next();
    });

    const api = express.Router();
    app.use('/api', api);

    // ---------- Công khai / xác thực ----------
    api.get('/health', (_req, res) => res.json({ ok: true, db: db.kind, time: Date.now() }));
    api.get('/config', (_req, res) => res.json({ registrationOpen: cfg.registrationOpen }));

    const setSession = (res: Response, token: string, expiresAt: number) =>
        res.cookie(SESSION_COOKIE, token, { httpOnly: true, secure: cfg.cookieSecure, sameSite: 'lax', path: '/', expires: new Date(expiresAt) });

    api.post('/auth/register', async (req, res) => {
        if (!cfg.registrationOpen) throw forbidden('Hệ thống đang tắt đăng ký tài khoản thí sinh. Liên hệ quản trị viên.');
        const { username, password, displayName } = req.body ?? {};
        const user = await auth.createUser(db, { username: String(username ?? ''), password: String(password ?? ''), displayName: String(displayName ?? ''), role: 'candidate' });
        const s = await auth.login(db, { username: user.username, password: String(password), ip: req.ip ?? '', userAgent: String(req.headers['user-agent'] ?? ''), ttlMs: cfg.sessionTtlMs });
        setSession(res, s.token, s.expiresAt);
        res.status(201).json({ user: s.user });
    });

    api.post('/auth/login', async (req, res) => {
        const s = await auth.login(db, {
            username: String(req.body?.username ?? ''),
            password: String(req.body?.password ?? ''),
            ip: req.ip ?? '',
            userAgent: String(req.headers['user-agent'] ?? ''),
            ttlMs: cfg.sessionTtlMs
        });
        setSession(res, s.token, s.expiresAt);
        if (s.user.role === 'admin') await audit(db, s.user, 'auth.login', {}, {}, req.ip);
        res.json({ user: s.user });
    });

    api.post('/auth/logout', async (req, res) => {
        await auth.logout(db, req.sessionToken);
        res.clearCookie(SESSION_COOKIE, { path: '/' });
        res.json({ ok: true });
    });

    api.get('/auth/me', (req, res) => res.json({ user: req.user ?? null }));

    // ---------- Thí sinh: ngân hàng đề đã xuất bản ----------
    api.get('/exams', async (_req, res) => res.json({ exams: await exams.listPublishedExams(db) }));

    api.get('/exams/:id', async (req, res) => {
        const info = await exams.getPublishedExamInfo(db, p(req, 'id'));
        const { versionId: _v, ...pub } = info;
        let mine = null;
        if (req.user?.role === 'candidate') {
            const rows = await db.all<{ id: string; status: string; deadline_at: number }>(
                'SELECT id, status, deadline_at FROM attempts WHERE exam_id = ? AND candidate_id = ? ORDER BY started_at DESC',
                [info.id, req.user.id]
            );
            const active = rows.find((r) => r.status === 'in_progress' && r.deadline_at > Date.now());
            const submitted = rows.filter((r) => r.status === 'submitted').length + rows.filter((r) => r.status === 'in_progress' && r.deadline_at <= Date.now()).length;
            const s = info.settings;
            const canStart = !!active || submitted === 0 || (s.allowRetake && (s.maxAttempts === 0 || submitted < s.maxAttempts));
            mine = { activeAttemptId: active?.id ?? null, submittedCount: submitted, lastAttemptId: rows[0]?.id ?? null, canStart };
        }
        res.json({ exam: pub, mine });
    });

    api.post('/exams/:id/attempts', requireUser, async (req, res) => {
        const r = await attempts.startAttempt(db, req.user!, p(req, 'id'));
        res.status(r.resumed ? 200 : 201).json(r);
    });

    api.get('/me/attempts', requireUser, async (req, res) => res.json({ attempts: await attempts.listMyAttempts(db, req.user!) }));

    // ---------- Phòng thi ----------
    api.get('/attempts/:id', requireUser, async (req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        res.json(await attempts.getAttemptState(db, req.user!, p(req, 'id')));
    });
    api.put('/attempts/:id/answers', requireUser, async (req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        res.json(await attempts.saveAnswers(db, req.user!, p(req, 'id'), req.body ?? {}));
    });
    api.post('/attempts/:id/events', requireUser, async (req, res) => {
        await attempts.logAttemptEvent(db, req.user!, p(req, 'id'), String(req.body?.type ?? ''));
        res.json({ ok: true });
    });
    api.post('/attempts/:id/submit', requireUser, async (req, res) => {
        const key = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
        res.setHeader('Cache-Control', 'no-store');
        res.json(await attempts.submitAttempt(db, req.user!, p(req, 'id'), req.body ?? {}, key));
    });
    api.get('/attempts/:id/result', requireUser, async (req, res) => res.json(await attempts.getResult(db, req.user!, p(req, 'id'))));
    api.get('/attempts/:id/review', requireUser, async (req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        res.json(await attempts.getReview(db, req.user!, p(req, 'id')));
    });

    // ---------- Ảnh ----------
    api.get('/media/:id', async (req, res) => {
        const id = p(req, 'id');
        if (!(await canAccessMedia(db, req.user ?? null, id))) throw notFound('Không tìm thấy ảnh.');
        const m = await getMedia(db, id);
        if (!m || !['image/png', 'image/jpeg', 'image/webp'].includes(m.mime)) throw notFound('Không tìm thấy ảnh.');
        res.setHeader('Content-Type', m.mime);
        res.setHeader('Content-Length', String(m.data.length));
        res.setHeader('Cache-Control', 'private, max-age=86400, immutable');
        res.setHeader('Content-Disposition', 'inline');
        res.end(m.data);
    });

    // ---------- Quản trị ----------
    const admin = express.Router();
    api.use('/admin', requireAdmin, admin);
    const ip = (req: Request) => req.ip;

    admin.get('/stats', async (_req, res) => {
        const count = async (sql: string, params: string[] = []) => Number((await db.get<{ c: number }>(sql, params))?.c ?? 0);
        const recent = await attempts.adminListAttempts(db, {});
        res.json({
            exams: {
                total: await count('SELECT COUNT(*) AS c FROM exams'),
                published: await count("SELECT COUNT(*) AS c FROM exams WHERE status = 'published'"),
                draft: await count("SELECT COUNT(*) AS c FROM exams WHERE status = 'draft'"),
                hidden: await count("SELECT COUNT(*) AS c FROM exams WHERE status = 'hidden'"),
                archived: await count("SELECT COUNT(*) AS c FROM exams WHERE status = 'archived'")
            },
            attempts: {
                total: await count('SELECT COUNT(*) AS c FROM attempts'),
                inProgress: await count("SELECT COUNT(*) AS c FROM attempts WHERE status = 'in_progress'"),
                submitted: await count("SELECT COUNT(*) AS c FROM attempts WHERE status = 'submitted'")
            },
            candidates: await count("SELECT COUNT(*) AS c FROM users WHERE role = 'candidate'"),
            recentAttempts: recent.slice(0, 8),
            recentImports: (await imports.listImportJobs(db)).slice(0, 5)
        });
    });

    admin.get('/system', async (_req, res) => {
        res.json({
            database: db.kind === 'postgres' ? 'PostgreSQL' : `SQLite (${path.relative(process.cwd(), cfg.sqlitePath) || cfg.sqlitePath})`,
            ocr: ocr.status(),
            libreoffice: findSoffice() ? { available: true, path: findSoffice() } : { available: false, path: null },
            uploadMaxMb: Math.round(cfg.uploadMaxBytes / 1048576),
            registrationOpen: cfg.registrationOpen,
            node: process.version
        });
    });

    // đề thi
    admin.get('/exams', async (req, res) => res.json({ exams: await exams.listAdminExams(db, { q: q(req, 'q'), status: q(req, 'status'), subject: q(req, 'subject') }) }));
    admin.post('/exams', async (req, res) => {
        const id = await exams.createExam(db, req.user!, req.body ?? {}, ip(req));
        res.status(201).json({ id });
    });
    admin.get('/exams/:id', async (req, res) => res.json(await exams.getAdminExam(db, p(req, 'id'))));
    admin.patch('/exams/:id', async (req, res) => {
        await exams.updateExam(db, req.user!, p(req, 'id'), req.body ?? {}, ip(req));
        res.json(await exams.getAdminExam(db, p(req, 'id')));
    });
    admin.get('/exams/:id/preview', async (req, res) => {
        const pv = await exams.getDraftPreview(db, p(req, 'id'));
        res.json({ exam: { id: pv.exam.id, title: pv.exam.title, subject: pv.exam.subject, examCode: pv.exam.examCode, durationSeconds: pv.exam.durationSeconds, totalScore: pv.exam.totalScore }, questions: pv.questions });
    });
    admin.post('/exams/:id/questions', async (req, res) => {
        const id = await exams.addQuestion(db, req.user!, p(req, 'id'), req.body ?? {}, ip(req));
        res.status(201).json({ id });
    });
    admin.post('/exams/:id/reorder', async (req, res) => {
        const order = Array.isArray(req.body?.order) ? req.body.order.map(String) : [];
        await exams.reorderQuestions(db, req.user!, p(req, 'id'), order, ip(req));
        res.json({ ok: true });
    });
    admin.post('/exams/:id/bulk-score', async (req, res) => {
        const ids = Array.isArray(req.body?.questionIds) ? req.body.questionIds.map(String) : [];
        res.json({ updated: await exams.bulkSetScore(db, req.user!, p(req, 'id'), ids, Number(req.body?.score), ip(req)) });
    });
    admin.post('/exams/:id/verify-all', async (req, res) => res.json(await exams.verifyAll(db, req.user!, p(req, 'id'), !!req.body?.includeWarnings, ip(req))));
    admin.post('/exams/:id/publish', async (req, res) => res.json(await exams.publishExam(db, req.user!, p(req, 'id'), ip(req))));
    admin.post('/exams/:id/status', async (req, res) => {
        const action = String(req.body?.action ?? '');
        if (!['hide', 'unhide', 'archive', 'restore'].includes(action)) throw badRequest('Thao tác không hợp lệ.');
        res.json({ status: await exams.setExamStatus(db, req.user!, p(req, 'id'), action as 'hide', ip(req)) });
    });
    admin.post('/exams/:id/duplicate', async (req, res) => res.status(201).json({ id: await exams.duplicateExam(db, req.user!, p(req, 'id'), ip(req)) }));
    admin.delete('/exams/:id', async (req, res) => {
        await exams.deleteExam(db, req.user!, p(req, 'id'), ip(req));
        res.json({ ok: true });
    });
    admin.get('/exams/:id/results.csv', async (req, res) => {
        const csv = await attempts.resultsCsv(db, p(req, 'id'));
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="ket-qua-${p(req, 'id').slice(0, 8)}.csv"`);
        res.send(csv);
    });

    // câu hỏi & đáp án
    admin.patch('/questions/:id', async (req, res) => {
        await exams.updateQuestion(db, req.user!, p(req, 'id'), req.body ?? {}, ip(req));
        res.json({ ok: true });
    });
    admin.delete('/questions/:id', async (req, res) => {
        await exams.deleteQuestion(db, req.user!, p(req, 'id'), ip(req));
        res.json({ ok: true });
    });
    admin.put('/questions/:id/answer-key', async (req, res) => {
        await exams.setAnswerKey(db, req.user!, p(req, 'id'), req.body ?? {}, ip(req));
        res.json({ ok: true });
    });
    admin.post('/questions/:id/verify', async (req, res) => {
        await exams.verifyQuestion(db, req.user!, p(req, 'id'), ip(req));
        res.json({ ok: true });
    });
    admin.delete('/questions/:id/verify', async (req, res) => {
        await exams.unverifyQuestion(db, req.user!, p(req, 'id'), ip(req));
        res.json({ ok: true });
    });

    // ảnh câu hỏi
    const imageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: cfg.imageMaxBytes, files: 1, fields: 5 } });
    admin.post('/media', imageUpload.single('file'), async (req, res) => {
        if (!req.file) throw badRequest('Chưa chọn ảnh.');
        const examId = String(req.body?.examId ?? '');
        if (examId && !(await db.get('SELECT id FROM exams WHERE id = ?', [examId]))) throw notFound('Không tìm thấy đề thi.');
        const img = await normalizeImage(req.file.buffer);
        const id = await storeMedia(db, { examId: examId || null, kind: 'image', data: img.data, mime: img.mime, width: img.width, height: img.height, createdBy: req.user!.id });
        await audit(db, req.user!, 'media.upload', { type: 'media', id }, { examId, size: img.data.length }, ip(req));
        res.status(201).json({ id, width: img.width, height: img.height });
    });

    // nhập file đề
    const docUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: cfg.uploadMaxBytes, files: 3, fields: 10 } });
    admin.post(
        '/imports',
        docUpload.fields([
            { name: 'exam', maxCount: 1 },
            { name: 'answer', maxCount: 1 },
            { name: 'solution', maxCount: 1 }
        ]),
        async (req, res) => {
            const f = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
            const pick = (k: string) => {
                const x = f[k]?.[0];
                // multer đọc tên file theo latin1: đổi lại UTF-8 để giữ tên tiếng Việt
                return x ? { originalname: Buffer.from(x.originalname, 'latin1').toString('utf8'), buffer: x.buffer, size: x.size } : undefined;
            };
            const jobId = await imports.createImportJob(db, cfg, req.user!, { exam: pick('exam'), answer: pick('answer'), solution: pick('solution') }, ip(req));
            void queue.enqueue(jobId);
            res.status(202).json({ id: jobId });
        }
    );
    admin.get('/imports', async (_req, res) => res.json({ jobs: await imports.listImportJobs(db) }));
    admin.get('/imports/:id', async (req, res) => res.json(await imports.getImportJob(db, p(req, 'id'))));
    admin.get('/uploads/:id/download', async (req, res) => {
        const u = await db.get<{ stored_path: string; original_name: string; mime: string }>('SELECT stored_path, original_name, mime FROM uploads WHERE id = ?', [p(req, 'id')]);
        if (!u) throw notFound();
        const file = path.join(cfg.dataDir, 'uploads', path.basename(u.stored_path));
        if (!fs.existsSync(file)) throw notFound('File gốc không còn trên máy chủ.');
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(u.original_name)}`);
        fs.createReadStream(file).pipe(res);
    });

    // kết quả & lịch sử thi
    admin.get('/attempts', async (req, res) => res.json({ attempts: await attempts.adminListAttempts(db, { examId: q(req, 'examId'), status: q(req, 'status'), q: q(req, 'q') }) }));
    admin.get('/attempts/:id', async (req, res) => {
        const id = p(req, 'id');
        const list = await attempts.adminListAttempts(db, {});
        const item = list.find((a) => a.id === id) ?? (await db.get('SELECT id FROM attempts WHERE id = ?', [id]) ? null : undefined);
        if (item === undefined) throw notFound('Không tìm thấy lượt thi.');
        const events = await attempts.adminAttemptEvents(db, id);
        const review = item?.status === 'submitted' ? await attempts.getReview(db, req.user!, id) : null;
        res.json({ attempt: item, events, review });
    });

    // nhật ký & người dùng
    admin.get('/audit', async (req, res) => {
        const limit = Math.min(500, Number(q(req, 'limit') ?? 200) || 200);
        const rows = await db.all<{ id: string; actor_name: string; action: string; target_type: string; target_id: string; details_json: string; ip: string; created_at: number }>(
            'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?',
            [limit]
        );
        res.json({ logs: rows.map((r) => ({ id: r.id, actor: r.actor_name, action: r.action, targetType: r.target_type, targetId: r.target_id, details: parseJson(r.details_json, {}), ip: r.ip, at: r.created_at })) });
    });
    admin.get('/users', async (_req, res) => {
        const rows = await db.all<{ id: string; username: string; display_name: string; role: string; disabled: number; created_at: number; last_login_at: number | null; attempts: number }>(
            `SELECT u.id, u.username, u.display_name, u.role, u.disabled, u.created_at, u.last_login_at,
                (SELECT COUNT(*) FROM attempts a WHERE a.candidate_id = u.id) AS attempts FROM users u ORDER BY u.created_at DESC LIMIT 1000`
        );
        res.json({ users: rows.map((r) => ({ id: r.id, username: r.username, displayName: r.display_name, role: r.role, disabled: !!r.disabled, createdAt: r.created_at, lastLoginAt: r.last_login_at, attemptCount: Number(r.attempts) })) });
    });
    admin.post('/users', async (req, res) => {
        const role = req.body?.role === 'admin' ? 'admin' : 'candidate';
        const u = await auth.createUser(db, { username: String(req.body?.username ?? ''), password: String(req.body?.password ?? ''), displayName: String(req.body?.displayName ?? ''), role });
        await audit(db, req.user!, 'user.create', { type: 'user', id: u.id }, { username: u.username, role }, ip(req));
        res.status(201).json({ user: u });
    });
    admin.patch('/users/:id', async (req, res) => {
        const id = p(req, 'id');
        if (id === req.user!.id) throw badRequest('Không thể tự khoá hoặc đổi vai trò của chính mình.');
        const target = await db.get<{ id: string }>('SELECT id FROM users WHERE id = ?', [id]);
        if (!target) throw notFound('Không tìm thấy người dùng.');
        if (typeof req.body?.disabled === 'boolean') {
            await db.run('UPDATE users SET disabled = ? WHERE id = ?', [req.body.disabled, id]);
            if (req.body.disabled) await db.run('DELETE FROM sessions WHERE user_id = ?', [id]);
        }
        if (req.body?.role === 'admin' || req.body?.role === 'candidate') {
            await db.run('UPDATE users SET role = ? WHERE id = ?', [req.body.role, id]);
            await db.run('DELETE FROM sessions WHERE user_id = ?', [id]);
        }
        await audit(db, req.user!, 'user.update', { type: 'user', id }, { disabled: req.body?.disabled, role: req.body?.role }, ip(req));
        res.json({ ok: true });
    });

    api.use((_req, _res, next) => next(notFound('Không tìm thấy API.')));

    // ---------- Giao diện (bản dựng) ----------
    if (fs.existsSync(path.join(cfg.clientDist, 'index.html'))) {
        app.use('/assets', express.static(path.join(cfg.clientDist, 'assets'), { immutable: true, maxAge: '365d', index: false }));
        app.use(express.static(cfg.clientDist, { index: false, maxAge: '1h' }));
        const indexHtml = fs.readFileSync(path.join(cfg.clientDist, 'index.html'));
        app.get(/^(?!\/api\/).*/, (_req, res) => {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.end(indexHtml);
        });
    } else {
        app.get('/', (_req, res) =>
            res
                .type('text/plain; charset=utf-8')
                .send('Máy chủ API đang chạy. Chưa có bản dựng giao diện: chạy "npm run build" (hoặc "npm run dev" để phát triển).')
        );
    }

    // ---------- Xử lý lỗi ----------
    app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
        if (err instanceof HttpError) return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
        if (err instanceof multer.MulterError) {
            const msg = err.code === 'LIMIT_FILE_SIZE' ? 'File vượt quá dung lượng cho phép.' : err.code === 'LIMIT_UNEXPECTED_FILE' ? 'Trường file không hợp lệ.' : `Lỗi tải file: ${err.message}`;
            return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: { code: err.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR', message: msg } });
        }
        if ((err as { type?: string })?.type === 'entity.parse.failed') return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Dữ liệu gửi lên không hợp lệ.' } });
        if ((err as { type?: string })?.type === 'entity.too.large') return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Dữ liệu gửi lên quá lớn.' } });
        console.error('[error]', err);
        res.status(500).json({ error: { code: 'INTERNAL', message: 'Lỗi máy chủ. Vui lòng thử lại.' } });
    });

    return app;
}
