// Tạo (hoặc đặt lại mật khẩu) tài khoản quản trị viên.
//   npm run create-admin -- <tên-đăng-nhập> [--name "Họ tên"] [--reset]
// Mật khẩu: nhập khi được hỏi (không hiện ra màn hình), hoặc đặt sẵn biến môi trường ADMIN_PASSWORD.
import readline from 'node:readline';
import { loadConfig } from '../config.ts';
import { openDb } from '../index.ts';
import { createUser, hashPassword, validateCredentials } from '../services/auth.ts';

function askHidden(question: string): Promise<string> {
    return new Promise((resolve) => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
        const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
        let asked = false;
        out._writeToOutput = (s: string) => {
            if (!asked) {
                out.output.write(s);
                asked = true;
            } else if (s.includes('\n')) out.output.write('\n');
        };
        rl.question(question, (a) => {
            rl.close();
            resolve(a);
        });
    });
}

const args = process.argv.slice(2);
const username = (args.find((a) => !a.startsWith('--')) ?? '').trim().toLowerCase();
const nameIdx = args.indexOf('--name');
const displayName = nameIdx >= 0 ? args[nameIdx + 1] : 'Quản trị viên';
const reset = args.includes('--reset');

if (!username) {
    console.error('Cách dùng: npm run create-admin -- <tên-đăng-nhập> [--name "Họ tên"] [--reset]');
    process.exit(1);
}

let password = process.env.ADMIN_PASSWORD ?? '';
if (!password) {
    if (!process.stdin.isTTY) {
        console.error('Không có ADMIN_PASSWORD và không thể hỏi mật khẩu (không phải terminal).');
        process.exit(1);
    }
    password = await askHidden('Mật khẩu (ít nhất 8 ký tự): ');
    const again = await askHidden('Nhập lại mật khẩu: ');
    if (password !== again) {
        console.error('Hai lần nhập không khớp.');
        process.exit(1);
    }
}

const db = await openDb(loadConfig());
try {
    validateCredentials(username, password);
    const existing = await db.get<{ id: string; role: string }>('SELECT id, role FROM users WHERE username = ?', [username]);
    if (existing) {
        if (!reset) {
            console.error(`Tài khoản "${username}" đã tồn tại. Thêm --reset để đặt lại mật khẩu và cấp quyền quản trị.`);
            process.exit(1);
        }
        await db.run("UPDATE users SET password_hash = ?, role = 'admin', disabled = 0 WHERE id = ?", [await hashPassword(password), existing.id]);
        await db.run('DELETE FROM sessions WHERE user_id = ?', [existing.id]);
        console.log(`Đã đặt lại mật khẩu và cấp quyền quản trị cho "${username}".`);
    } else {
        await createUser(db, { username, password, displayName, role: 'admin' });
        console.log(`Đã tạo tài khoản quản trị "${username}".`);
    }
} catch (e) {
    console.error('Lỗi:', (e as Error).message);
    process.exitCode = 1;
} finally {
    await db.close();
}
