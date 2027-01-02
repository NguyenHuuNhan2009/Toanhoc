// Lưu và phục vụ ảnh của đề thi (lưu trong cơ sở dữ liệu, không nằm trong thư mục web).
// Ảnh tải lên được giải mã rồi mã hoá lại (PNG/JPEG/WEBP): bỏ siêu dữ liệu, chặn file giả dạng ảnh.
// Quyền xem: quản trị viên xem mọi ảnh; thí sinh chỉ xem ảnh thuộc nội dung đề đã xuất bản,
// ảnh trong lời giải chỉ xem được sau khi đã nộp bài và đề cho phép xem lời giải.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import type { Db } from '../db/index.ts';
import type { User } from '../../shared/types.ts';
import { badRequest, newId, parseJson, sha256 } from '../lib/util.ts';
import type { VersionMeta } from './exams.ts';

export const ALLOWED_IMAGE_MIME = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp'];
const MAX_DIM = 4000;

export async function normalizeImage(buf: Buffer): Promise<{ data: Buffer; mime: string; width: number; height: number }> {
    let img;
    try {
        img = await loadImage(buf);
    } catch {
        throw badRequest('File ảnh không hợp lệ hoặc định dạng không được hỗ trợ (chỉ nhận PNG, JPG, WEBP, GIF, BMP).');
    }
    if (!img.width || !img.height) throw badRequest('Ảnh rỗng.');
    const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
    if (isJpeg) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    if (isJpeg) return { data: c.toBuffer('image/jpeg', 92), mime: 'image/jpeg', width: w, height: h };
    return { data: c.toBuffer('image/png'), mime: 'image/png', width: w, height: h };
}

export async function storeMedia(
    db: Db,
    m: { examId: string | null; kind: 'image' | 'source_page'; data: Buffer; mime: string; width: number | null; height: number | null; uploadId?: string | null; page?: number | null; createdBy: string | null }
): Promise<string> {
    const id = newId();
    await db.run(
        'INSERT INTO media (id, exam_id, kind, mime, data, size, width, height, sha256, upload_id, page, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, m.examId, m.kind, m.mime, m.data, m.data.length, m.width, m.height, sha256(m.data), m.uploadId ?? null, m.page ?? null, m.createdBy, Date.now()]
    );
    return id;
}

export async function getMedia(db: Db, id: string) {
    return db.get<{ id: string; exam_id: string | null; kind: string; mime: string; data: Buffer; size: number }>(
        'SELECT id, exam_id, kind, mime, data, size FROM media WHERE id = ?',
        [id]
    );
}

export async function canAccessMedia(db: Db, user: User | null, mediaId: string): Promise<boolean> {
    if (!user) return false;
    if (user.role === 'admin') return true;
    // ảnh nội dung đề: thuộc phiên bản đang xuất bản, hoặc phiên bản thí sinh đã/đang làm
    const pub = await db.get(
        `SELECT 1 AS ok FROM version_media vm JOIN exam_versions v ON v.id = vm.version_id
         WHERE vm.media_id = ? AND vm.scope = 'public' AND (
            EXISTS (SELECT 1 FROM exams e WHERE e.current_version_id = v.id AND e.status = 'published')
            OR EXISTS (SELECT 1 FROM attempts a WHERE a.exam_version_id = v.id AND a.candidate_id = ?)
         ) LIMIT 1`,
        [mediaId, user.id]
    );
    if (pub) return true;
    // ảnh trong lời giải: chỉ sau khi nộp bài và đề cho phép xem lời giải
    const rows = await db.all<{ meta_json: string }>(
        `SELECT v.meta_json FROM version_media vm JOIN exam_versions v ON v.id = vm.version_id
         JOIN attempts a ON a.exam_version_id = v.id
         WHERE vm.media_id = ? AND vm.scope = 'explanation' AND a.candidate_id = ? AND a.status = 'submitted'`,
        [mediaId, user.id]
    );
    return rows.some((r) => {
        const s = parseJson<VersionMeta>(r.meta_json, {} as VersionMeta).settings;
        return !!s && s.allowReviewAnswers && s.allowViewExplanation;
    });
}

// ---------- Chuyển ảnh WMF/EMF (công thức MathType) sang PNG bằng LibreOffice nếu có ----------
let sofficePath: string | null | undefined;

export function findSoffice(): string | null {
    if (sofficePath !== undefined) return sofficePath;
    const candidates = [
        process.env.LIBREOFFICE_PATH,
        '/usr/bin/soffice',
        '/usr/local/bin/soffice',
        '/usr/lib/libreoffice/program/soffice',
        '/Applications/LibreOffice.app/Contents/MacOS/soffice',
        'C:\\Program Files\\LibreOffice\\program\\soffice.exe'
    ].filter(Boolean) as string[];
    sofficePath = candidates.find((p) => fs.existsSync(p)) ?? null;
    return sofficePath;
}

/** Chuyển nhiều ảnh vector một lần. Trả về map tên -> PNG; ảnh nào lỗi thì bỏ qua. */
export async function convertVectorImages(items: { key: string; data: Buffer; ext: string }[]): Promise<Map<string, Buffer>> {
    const out = new Map<string, Buffer>();
    const soffice = findSoffice();
    if (!soffice || !items.length) return out;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vsat-wmf-'));
    try {
        const files = items.map((it, i) => {
            const f = path.join(dir, `img${i}.${it.ext}`);
            fs.writeFileSync(f, it.data);
            return f;
        });
        await new Promise<void>((resolve) => {
            execFile(
                soffice,
                ['--headless', '--norestore', `-env:UserInstallation=file://${dir.replace(/\\/g, '/')}/profile`, '--convert-to', 'png', '--outdir', dir, ...files],
                { timeout: 120000 },
                () => resolve()
            );
        });
        items.forEach((it, i) => {
            const png = path.join(dir, `img${i}.png`);
            if (fs.existsSync(png)) out.set(it.key, fs.readFileSync(png));
        });
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
    return out;
}
