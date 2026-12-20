// npm run test:pg — chạy toàn bộ kiểm thử trên PostgreSQL.
// - Nếu đã đặt TEST_DATABASE_URL: dùng luôn CSDL đó (mỗi máy chủ kiểm thử tạo một schema riêng).
// - Nếu chưa: thử dựng một cụm PostgreSQL tạm (cần initdb/pg_ctl trong PATH hoặc PG_BIN), chạy xong thì xoá.
import { spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const testArgs = ['--disable-warning=ExperimentalWarning', '--test', '--test-concurrency=1', ...process.argv.slice(2)];
if (process.argv.length <= 2) testArgs.push(...fs.readdirSync('tests').filter((f) => f.endsWith('.test.ts')).map((f) => path.join('tests', f)));

function run(url) {
    const r = spawnSync(process.execPath, testArgs, { stdio: 'inherit', env: { ...process.env, TEST_DATABASE_URL: url } });
    return r.status ?? 1;
}

if (process.env.TEST_DATABASE_URL) process.exit(run(process.env.TEST_DATABASE_URL));

function findBin(name) {
    const dirs = [process.env.PG_BIN, ...(process.env.PATH ?? '').split(path.delimiter)];
    if (fs.existsSync('/usr/lib/postgresql')) for (const v of fs.readdirSync('/usr/lib/postgresql').sort().reverse()) dirs.push(`/usr/lib/postgresql/${v}/bin`);
    for (const d of dirs) if (d && fs.existsSync(path.join(d, name))) return path.join(d, name);
    return null;
}
const initdb = findBin('initdb');
const pgctl = findBin('pg_ctl');
if (!initdb || !pgctl) {
    console.error('Không tìm thấy PostgreSQL (initdb/pg_ctl). Đặt TEST_DATABASE_URL=postgres://... hoặc PG_BIN=/đường/dẫn/bin.');
    process.exit(1);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vsat-pg-'));
const port = 54000 + Math.floor(Math.random() * 1000);
const asRoot = process.getuid?.() === 0;
// PostgreSQL không chạy dưới quyền root: khi đó dùng tài khoản "postgres" nếu có
const wrap = (bin, args) => (asRoot ? ['su', ['postgres', '-s', '/bin/sh', '-c', [bin, ...args].map((a) => `'${a}'`).join(' ')]] : [bin, args]);
if (asRoot) execFileSync('chown', ['postgres', dir]);
const exec = (bin, args) => {
    const [b, a] = wrap(bin, args);
    execFileSync(b, a, { stdio: 'pipe' });
};
let code = 1;
try {
    exec(initdb, ['-D', path.join(dir, 'data'), '-U', 'vsat', '--auth=trust', '-E', 'UTF8', '--locale=C']);
    exec(pgctl, ['-D', path.join(dir, 'data'), '-o', `-p ${port} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off`, '-l', path.join(dir, 'log'), '-w', 'start']);
    console.log(`PostgreSQL tạm đang chạy ở cổng ${port}`);
    code = run(`postgres://vsat@127.0.0.1:${port}/postgres`);
} catch (e) {
    console.error('Không dựng được PostgreSQL tạm:', e.stderr?.toString() || e.message);
} finally {
    try {
        exec(pgctl, ['-D', path.join(dir, 'data'), '-m', 'fast', '-w', 'stop']);
    } catch {}
    fs.rmSync(dir, { recursive: true, force: true });
}
process.exit(code);
