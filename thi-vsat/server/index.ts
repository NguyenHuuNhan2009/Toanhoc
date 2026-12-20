// Điểm khởi động máy chủ: đọc cấu hình, mở cơ sở dữ liệu, cập nhật lược đồ, tạo quản trị viên đầu tiên
// (nếu có ADMIN_USERNAME/ADMIN_PASSWORD), chạy bộ tự nộp bài khi hết giờ, rồi lắng nghe.
import type { Server } from 'node:http';
import { loadConfig, type Config } from './config.ts';
import { openPostgres, openSqlite, type Db } from './db/index.ts';
import { migrate } from './db/schema.ts';
import { createApp } from './app.ts';
import { ensureBootstrapAdmin, purgeExpiredSessions } from './services/auth.ts';
import { sweepExpiredAttempts } from './services/attempts.ts';
import { ImportQueue } from './services/imports.ts';
import { OcrService } from './parsing/ocr.ts';

export async function openDb(cfg: Config): Promise<Db> {
    const db = cfg.databaseUrl ? await openPostgres(cfg.databaseUrl) : await openSqlite(cfg.sqlitePath);
    await migrate(db);
    return db;
}

export async function startServer(cfg: Config = loadConfig()) {
    const db = await openDb(cfg);
    const boot = await ensureBootstrapAdmin(db, cfg.adminUsername, cfg.adminPassword, cfg.adminResetPassword);
    if (boot?.action === 'created') console.log(`[khởi tạo] Đã tạo tài khoản quản trị "${boot.username}" từ ADMIN_USERNAME/ADMIN_PASSWORD.`);
    if (boot?.action === 'reset')
        console.warn(`[khởi tạo] Đã đặt lại mật khẩu quản trị "${boot.username}" theo ADMIN_RESET_PASSWORD. Hãy tắt ADMIN_RESET_PASSWORD sau khi đăng nhập.`);
    if (boot?.action === 'not_found') console.warn(`[khởi tạo] ADMIN_RESET_PASSWORD: không có tài khoản "${boot.username}" nên không đặt lại mật khẩu nào.`);
    const hasAdmin = await db.get("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
    if (!hasAdmin) console.warn('[cảnh báo] Chưa có tài khoản quản trị. Tạo bằng: npm run create-admin -- <tên-đăng-nhập>');

    const ocr = new OcrService(cfg.dataDir, cfg.ocrLangs, cfg.ocrEnabled);
    const queue = new ImportQueue(db, cfg, ocr);
    await queue.resume();
    const app = createApp({ db, cfg, ocr, queue });

    // tự nộp bài các lượt đã hết giờ (kể cả khi thí sinh đã đóng trình duyệt)
    const sweep = setInterval(() => {
        sweepExpiredAttempts(db).catch((e) => console.error('[sweep]', e));
        purgeExpiredSessions(db).catch(() => {});
    }, cfg.sweepIntervalMs);
    sweep.unref();

    const server: Server = await new Promise((resolve) => {
        const s = app.listen(cfg.port, cfg.host, () => resolve(s));
    });
    const close = async () => {
        clearInterval(sweep);
        await new Promise((r) => server.close(r));
        await queue.idle();
        await ocr.close();
        await db.close();
    };
    return { app, server, db, cfg, ocr, queue, close };
}

const isMain = import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('server/index.ts');
if (isMain) {
    const cfg = loadConfig();
    startServer(cfg)
        .then(({ server, close }) => {
            const addr = server.address();
            const port = typeof addr === 'object' && addr ? addr.port : cfg.port;
            console.log(`Hệ thống thi VSAT CBT đang chạy: http://localhost:${port}  (CSDL: ${cfg.databaseUrl ? 'PostgreSQL' : cfg.sqlitePath})`);
            const stop = () => close().then(() => process.exit(0));
            process.on('SIGINT', stop);
            process.on('SIGTERM', stop);
        })
        .catch((err) => {
            console.error('Không khởi động được máy chủ:', err);
            process.exit(1);
        });
}
