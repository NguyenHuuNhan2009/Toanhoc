// Chép bản dựng (dist/) ra thư mục nova-music/ để GitHub Pages phục vụ trực tiếp.
// Chỉ thay những mục có trong dist/ (index.html, assets/, demo/, favicon.svg…),
// không đụng tới nguon/ hay ảnh xem trước.
import { cpSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '..', 'dist');
const target = resolve(here, '..', '..');

if (!existsSync(join(dist, 'index.html'))) {
    console.error('Chưa có bản dựng: chạy "npm run build" trước.');
    process.exit(1);
}
for (const entry of readdirSync(dist)) {
    const to = join(target, entry);
    rmSync(to, { recursive: true, force: true });
    cpSync(join(dist, entry), to, { recursive: true });
    console.log('  →', entry);
}
console.log('Đã chép bản dựng vào', target);
