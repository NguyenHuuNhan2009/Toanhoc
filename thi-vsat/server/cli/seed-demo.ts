// Nạp ĐỀ MẪU MINH HOẠ (tự soạn, đáp án đã kiểm tra) để thử toàn bộ luồng thi.
//   npm run seed:demo -- --admin <tên-đăng-nhập-quản-trị>
// Đề được nhập qua đúng quy trình nhập JSON, sau đó quản trị viên được chỉ định xác nhận đáp án và xuất bản.
// Không chạy tự động: chỉ khi quản trị viên gọi lệnh này.
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig, ROOT_DIR } from '../config.ts';
import { openDb } from '../index.ts';
import { ImportQueue, createImportJob, getImportJob } from '../services/imports.ts';
import { OcrService } from '../parsing/ocr.ts';
import { publishExam, verifyAll } from '../services/exams.ts';
import type { User } from '../../shared/types.ts';

const args = process.argv.slice(2);
const i = args.indexOf('--admin');
const username = i >= 0 ? args[i + 1] : '';
if (!username) {
    console.error('Cách dùng: npm run seed:demo -- --admin <tên-đăng-nhập-quản-trị>');
    process.exit(1);
}
const cfg = loadConfig();
const db = await openDb(cfg);
try {
    const row = await db.get<{ id: string; username: string; display_name: string; role: 'admin' | 'candidate' }>('SELECT * FROM users WHERE username = ?', [username]);
    if (!row || row.role !== 'admin') throw new Error(`Không có tài khoản quản trị "${username}". Tạo trước bằng: npm run create-admin -- ${username}`);
    const admin: User = { id: row.id, username: row.username, displayName: row.display_name, role: 'admin' };
    const file = path.join(ROOT_DIR, 'tests', 'fixtures', 'de-mau-minh-hoa.json');
    const buf = fs.readFileSync(file);
    const ocr = new OcrService(cfg.dataDir, cfg.ocrLangs, false);
    const queue = new ImportQueue(db, cfg, ocr);
    const jobId = await createImportJob(db, cfg, admin, { exam: { originalname: path.basename(file), buffer: buf, size: buf.length } });
    await queue.enqueue(jobId);
    const job = await getImportJob(db, jobId);
    if (job.status !== 'done' || !job.examId) throw new Error(`Nhập đề mẫu thất bại: ${job.error}`);
    const v = await verifyAll(db, admin, job.examId, false);
    const { versionNo } = await publishExam(db, admin, job.examId);
    console.log(`Đã nạp và xuất bản đề mẫu (mã đề ${job.examId}, ${v.verified} câu đã xác nhận, phiên bản ${versionNo}).`);
} catch (e) {
    console.error('Lỗi:', (e as Error).message);
    process.exitCode = 1;
} finally {
    await db.close();
}
