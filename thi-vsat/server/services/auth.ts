// AuthorizationService: tài khoản, mật khẩu (scrypt), phiên đăng nhập (cookie httpOnly).
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import type { Db } from '../db/index.ts';
import type { Role, User } from '../../shared/types.ts';
import { badRequest, conflict, HttpError, newId, sha256 } from '../lib/util.ts';

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, keylen: number, opts: crypto.ScryptOptions) => Promise<Buffer>;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

export async function hashPassword(password: string): Promise<string> {
    const salt = crypto.randomBytes(16);
    const key = await scrypt(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 64 * 1024 * 1024 });
    return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
    const parts = stored.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, N, r, p, saltB64, keyB64] = parts;
    const expected = Buffer.from(keyB64, 'base64');
    const key = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length, {
        N: Number(N),
        r: Number(r),
        p: Number(p),
        maxmem: 64 * 1024 * 1024
    });
    return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}

export const USERNAME_RE = /^[a-z0-9_.-]{3,32}$/;

export function validateCredentials(username: string, password: string, displayName?: string) {
    if (!USERNAME_RE.test(username)) throw badRequest('Tên đăng nhập gồm 3–32 ký tự: chữ thường không dấu, số, dấu chấm, gạch dưới, gạch ngang.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 200) throw badRequest('Mật khẩu cần ít nhất 8 ký tự.');
    if (displayName !== undefined && (displayName.trim().length < 2 || displayName.trim().length > 80))
        throw badRequest('Họ tên cần từ 2 đến 80 ký tự.');
}

interface UserRow {
    id: string;
    username: string;
    display_name: string;
    password_hash: string;
    role: Role;
    disabled: number;
}

const toUser = (r: UserRow): User => ({ id: r.id, username: r.username, displayName: r.display_name, role: r.role });

export async function createUser(db: Db, input: { username: string; displayName: string; password: string; role: Role }): Promise<User> {
    const username = input.username.trim().toLowerCase();
    validateCredentials(username, input.password, input.displayName);
    const exists = await db.get('SELECT id FROM users WHERE username = ?', [username]);
    if (exists) throw conflict('USERNAME_TAKEN', 'Tên đăng nhập đã được sử dụng.');
    const id = newId();
    await db.run('INSERT INTO users (id, username, display_name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
        id,
        username,
        input.displayName.trim(),
        await hashPassword(input.password),
        input.role,
        Date.now()
    ]);
    return { id, username, displayName: input.displayName.trim(), role: input.role };
}

// ---- Giới hạn số lần đăng nhập sai (trong bộ nhớ) ----
const failures = new Map<string, { count: number; resetAt: number }>();
const MAX_FAILS = 10;
const WINDOW_MS = 15 * 60 * 1000;

function checkRate(key: string) {
    const f = failures.get(key);
    if (f && f.resetAt > Date.now() && f.count >= MAX_FAILS)
        throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.');
}
function recordFail(key: string) {
    const f = failures.get(key);
    if (!f || f.resetAt < Date.now()) failures.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
    else f.count++;
}

export async function login(
    db: Db,
    input: { username: string; password: string; ip: string; userAgent: string; ttlMs: number }
): Promise<{ token: string; user: User; expiresAt: number }> {
    const username = String(input.username || '').trim().toLowerCase();
    const key = `${input.ip}|${username}`;
    checkRate(key);
    const row = await db.get<UserRow>('SELECT * FROM users WHERE username = ?', [username]);
    const ok = row ? await verifyPassword(String(input.password || ''), row.password_hash) : await verifyPassword('x', DUMMY_HASH);
    if (!row || !ok) {
        recordFail(key);
        throw new HttpError(401, 'INVALID_CREDENTIALS', 'Tên đăng nhập hoặc mật khẩu không đúng.');
    }
    if (row.disabled) throw new HttpError(403, 'ACCOUNT_DISABLED', 'Tài khoản đã bị khoá. Liên hệ quản trị viên.');
    failures.delete(key);
    const token = crypto.randomBytes(32).toString('base64url');
    const now = Date.now();
    const expiresAt = now + input.ttlMs;
    await db.run('INSERT INTO sessions (id, user_id, created_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?)', [
        sha256(token),
        row.id,
        now,
        expiresAt,
        input.ip,
        input.userAgent.slice(0, 300)
    ]);
    await db.run('UPDATE users SET last_login_at = ? WHERE id = ?', [now, row.id]);
    return { token, user: toUser(row), expiresAt };
}

// băm giả để thời gian phản hồi không lộ việc tài khoản có tồn tại hay không
const DUMMY_HASH = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(64).toString('base64');

export async function getSessionUser(db: Db, token: string | undefined): Promise<User | null> {
    if (!token || token.length > 200) return null;
    const row = await db.get<UserRow & { expires_at: number }>(
        `SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
        [sha256(token)]
    );
    if (!row || row.expires_at < Date.now() || row.disabled) return null;
    return toUser(row);
}

export async function logout(db: Db, token: string | undefined) {
    if (token) await db.run('DELETE FROM sessions WHERE id = ?', [sha256(token)]);
}

export async function purgeExpiredSessions(db: Db) {
    await db.run('DELETE FROM sessions WHERE expires_at < ?', [Date.now()]);
}

/**
 * Tài khoản quản trị từ biến môi trường ADMIN_USERNAME/ADMIN_PASSWORD:
 * - chưa có quản trị viên nào: tạo tài khoản này;
 * - reset = true (ADMIN_RESET_PASSWORD): đặt lại mật khẩu (và quyền quản trị) cho đúng tài khoản này, đăng xuất mọi phiên của nó.
 *   Dùng khi quên mật khẩu trên nơi triển khai không chạy được lệnh (ví dụ Render). Tắt biến này sau khi đăng nhập lại.
 */
export async function ensureBootstrapAdmin(
    db: Db,
    rawUsername: string | null,
    password: string | null,
    reset = false
): Promise<{ username: string; action: 'created' | 'reset' | 'not_found' } | null> {
    if (!rawUsername || !password) return null;
    const username = rawUsername.trim().toLowerCase();
    if (reset) {
        validateCredentials(username, password);
        const existing = await db.get<{ id: string }>('SELECT id FROM users WHERE username = ?', [username]);
        if (existing) {
            await db.run("UPDATE users SET password_hash = ?, role = 'admin', disabled = ? WHERE id = ?", [await hashPassword(password), false, existing.id]);
            await db.run('DELETE FROM sessions WHERE user_id = ?', [existing.id]);
            return { username, action: 'reset' };
        }
    }
    const admin = await db.get("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
    if (admin) return reset ? { username, action: 'not_found' } : null;
    const u = await createUser(db, { username, password, displayName: 'Quản trị viên', role: 'admin' });
    return { username: u.username, action: 'created' };
}
