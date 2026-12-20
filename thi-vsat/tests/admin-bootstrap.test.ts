// Tài khoản quản trị từ biến môi trường: tạo lần đầu, không ghi đè khi đã có, đặt lại mật khẩu khi bật ADMIN_RESET_PASSWORD.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bootServer, stopServer, Client } from './helpers.ts';
import { ensureBootstrapAdmin } from '../server/services/auth.ts';

test('ADMIN_USERNAME/ADMIN_PASSWORD tạo quản trị viên; ADMIN_RESET_PASSWORD đặt lại mật khẩu và đăng xuất phiên cũ', async () => {
    const s = await bootServer({ adminUsername: 'quantri', adminPassword: 'mat-khau-dau-tien' });
    try {
        const login = (password: string) => new Client(s.base).post('/api/auth/login', { username: 'quantri', password });
        const c = new Client(s.base);
        assert.equal((await c.post('/api/auth/login', { username: 'quantri', password: 'mat-khau-dau-tien' })).status, 200);
        assert.equal((await c.get('/api/admin/exams')).status, 200);

        // đã có quản trị viên: không tạo thêm, không đổi mật khẩu nếu không bật reset
        assert.equal(await ensureBootstrapAdmin(s.db, 'quantri', 'mat-khau-khac-123'), null);
        assert.equal((await login('mat-khau-khac-123')).status, 401);

        const r = await ensureBootstrapAdmin(s.db, 'QuanTri', 'mat-khau-moi-456', true);
        assert.deepEqual(r, { username: 'quantri', action: 'reset' });
        assert.equal((await login('mat-khau-dau-tien')).status, 401);
        assert.equal((await login('mat-khau-moi-456')).status, 200);
        assert.equal((await c.get('/api/admin/exams')).status, 401); // phiên cũ bị đăng xuất

        assert.deepEqual(await ensureBootstrapAdmin(s.db, 'khong-co', 'mat-khau-moi-456', true), { username: 'khong-co', action: 'not_found' });
        await assert.rejects(ensureBootstrapAdmin(s.db, 'quantri', 'ngan', true));
    } finally {
        await stopServer(s);
    }
});
