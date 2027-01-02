// Tiện ích kiểm thử: dựng máy chủ thật với cơ sở dữ liệu tạm (SQLite, hoặc PostgreSQL nếu đặt TEST_DATABASE_URL),
// và một máy khách HTTP có cookie để đóng vai thí sinh / quản trị viên.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../server/config.ts';
import { startServer } from '../server/index.ts';
import { createUser } from '../server/services/auth.ts';

export type TestServer = Awaited<ReturnType<typeof startServer>> & { base: string; dir: string };

export async function bootServer(overrides: Record<string, unknown> = {}): Promise<TestServer> {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vsat-test-'));
    let databaseUrl: string | null = null;
    if (process.env.TEST_DATABASE_URL) {
        // mỗi lần dựng dùng một schema PostgreSQL riêng
        const pg = (await import('pg')).default;
        const schema = `t_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
        const c = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
        await c.connect();
        await c.query(`CREATE SCHEMA ${schema}`);
        await c.end();
        const u = new URL(process.env.TEST_DATABASE_URL);
        u.searchParams.set('options', `-c search_path=${schema}`);
        databaseUrl = u.toString();
    }
    const cfg = loadConfig({
        env: 'test',
        port: 0,
        host: '127.0.0.1',
        dataDir: dir,
        sqlitePath: path.join(dir, 'test.db'),
        databaseUrl,
        cookieSecure: false,
        sweepIntervalMs: 3_600_000,
        ...overrides
    });
    const s = await startServer(cfg);
    const addr = s.server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    return { ...s, base: `http://127.0.0.1:${port}`, dir };
}

export async function stopServer(s: TestServer) {
    await s.close();
    fs.rmSync(s.dir, { recursive: true, force: true });
}

export class Client {
    cookie = '';
    base: string;
    constructor(base: string) {
        this.base = base;
    }
    async req(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
        const h: Record<string, string> = { 'x-requested-with': 'vsat-cbt', ...headers };
        if (this.cookie) h.cookie = this.cookie;
        let payload: FormData | string | undefined;
        if (body instanceof FormData) payload = body;
        else if (body !== undefined) {
            h['content-type'] = 'application/json';
            payload = JSON.stringify(body);
        }
        const res = await fetch(this.base + url, { method, headers: h, body: payload });
        const set = res.headers.getSetCookie();
        for (const c of set) {
            const [kv] = c.split(';');
            if (kv.startsWith('vsat_sid=')) this.cookie = kv.endsWith('=') ? '' : kv;
        }
        const text = await res.text();
        let json: any = null;
        try {
            json = text ? JSON.parse(text) : null;
        } catch {
            json = text;
        }
        return { status: res.status, json, text, headers: res.headers };
    }
    get(url: string) {
        return this.req('GET', url);
    }
    post(url: string, body?: unknown, headers?: Record<string, string>) {
        return this.req('POST', url, body ?? {}, headers);
    }
    put(url: string, body?: unknown) {
        return this.req('PUT', url, body ?? {});
    }
    patch(url: string, body?: unknown) {
        return this.req('PATCH', url, body ?? {});
    }
    del(url: string) {
        return this.req('DELETE', url);
    }
}

export async function adminClient(s: TestServer, username = 'quantri'): Promise<Client> {
    await createUser(s.db, { username, password: 'matkhau-quantri', displayName: 'Quản trị kiểm thử', role: 'admin' });
    const c = new Client(s.base);
    const r = await c.post('/api/auth/login', { username, password: 'matkhau-quantri' });
    if (r.status !== 200) throw new Error('đăng nhập quản trị thất bại ' + r.text);
    return c;
}

export async function candidateClient(s: TestServer, username: string): Promise<Client> {
    const c = new Client(s.base);
    const r = await c.post('/api/auth/register', { username, password: 'matkhau-thisinh', displayName: `Thí sinh ${username}` });
    if (r.status !== 201) throw new Error('đăng ký thất bại ' + r.text);
    return c;
}

export async function uploadImport(c: Client, files: { exam: [Buffer, string]; answer?: [Buffer, string]; solution?: [Buffer, string] }) {
    const fd = new FormData();
    for (const [k, v] of Object.entries(files)) if (v) fd.append(k, new Blob([new Uint8Array(v[0])]), v[1]);
    return c.post('/api/admin/imports', fd);
}

export async function waitImport(s: TestServer, c: Client, jobId: string) {
    await s.queue.idle();
    for (let i = 0; i < 200; i++) {
        const r = await c.get(`/api/admin/imports/${jobId}`);
        if (r.json.status === 'done' || r.json.status === 'failed') return r.json;
        await new Promise((res) => setTimeout(res, 100));
    }
    throw new Error('quá thời gian chờ nhập file');
}
