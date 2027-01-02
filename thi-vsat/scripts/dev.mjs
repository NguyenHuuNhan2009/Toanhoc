// npm run dev — chạy song song máy chủ API (tự nạp lại khi sửa code) và Vite (giao diện, có proxy /api tới máy chủ).
import { spawn } from 'node:child_process';

const procs = [
    ['api', ['--disable-warning=ExperimentalWarning', '--watch', 'server/index.ts']],
    ['web', ['node_modules/vite/bin/vite.js', '--config', 'client/vite.config.ts']]
].map(([name, args]) => {
    const p = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, FORCE_COLOR: '1' } });
    const tag = name === 'api' ? '\x1b[36m[api]\x1b[0m ' : '\x1b[35m[web]\x1b[0m ';
    const pipe = (src, dst) => {
        let buf = '';
        src.on('data', (d) => {
            buf += d;
            const lines = buf.split('\n');
            buf = lines.pop();
            for (const l of lines) dst.write(tag + l + '\n');
        });
    };
    pipe(p.stdout, process.stdout);
    pipe(p.stderr, process.stderr);
    p.on('exit', (code) => {
        console.log(`${tag}đã dừng (mã ${code})`);
        stop(code ?? 0);
    });
    return p;
});

let stopping = false;
function stop(code = 0) {
    if (stopping) return;
    stopping = true;
    for (const p of procs) if (p.exitCode === null) p.kill('SIGTERM');
    setTimeout(() => process.exit(code), 300);
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
