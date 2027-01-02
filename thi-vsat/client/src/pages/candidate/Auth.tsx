import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../../lib/auth.tsx';
import { errorMessage } from '../../lib/api.ts';
import { Alert } from '../../components/ui.tsx';
import { LogoMark } from '../../components/Logo.tsx';

function safeNext(next: string | null, fallback: string) {
    return next && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="flex justify-center px-4 py-12">
            <div className="card w-full max-w-sm p-6">
                <div className="mb-5 flex items-center gap-3">
                    <LogoMark />
                    <h1 className="text-lg font-semibold text-navy-900">{title}</h1>
                </div>
                {children}
            </div>
        </div>
    );
}

export function LoginPage() {
    const { user, login } = useAuth();
    const [sp] = useSearchParams();
    const nav = useNavigate();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    if (user) return <Navigate to={safeNext(sp.get('next'), user.role === 'admin' ? '/quan-tri' : '/')} replace />;
    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setErr('');
        setBusy(true);
        try {
            const u = await login(username.trim(), password);
            nav(safeNext(sp.get('next'), u.role === 'admin' ? '/quan-tri' : '/'), { replace: true });
        } catch (e) {
            setErr(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };
    return (
        <Shell title="Đăng nhập">
            <form onSubmit={submit} className="space-y-4">
                {err && <Alert kind="error">{err}</Alert>}
                <div>
                    <label className="label" htmlFor="u">
                        Tên đăng nhập
                    </label>
                    <input id="u" className="input" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
                </div>
                <div>
                    <label className="label" htmlFor="p">
                        Mật khẩu
                    </label>
                    <input id="p" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
                <button className="btn-primary w-full" disabled={busy}>
                    {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
                </button>
                <p className="text-center text-sm text-slate-600">
                    Chưa có tài khoản?{' '}
                    <Link to={`/dang-ky${sp.get('next') ? `?next=${encodeURIComponent(sp.get('next')!)}` : ''}`} className="font-medium text-brand-700 hover:underline">
                        Đăng ký thí sinh
                    </Link>
                </p>
            </form>
        </Shell>
    );
}

export function RegisterPage() {
    const { user, register, registrationOpen } = useAuth();
    const [sp] = useSearchParams();
    const nav = useNavigate();
    const [f, setF] = useState({ displayName: '', username: '', password: '', confirm: '' });
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    if (user) return <Navigate to={safeNext(sp.get('next'), '/')} replace />;
    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setErr('');
        if (f.password !== f.confirm) return setErr('Mật khẩu nhập lại không khớp.');
        setBusy(true);
        try {
            await register(f.username.trim().toLowerCase(), f.password, f.displayName.trim());
            nav(safeNext(sp.get('next'), '/'), { replace: true });
        } catch (e) {
            setErr(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };
    if (!registrationOpen)
        return (
            <Shell title="Đăng ký">
                <Alert kind="info">Hệ thống đang tắt đăng ký. Vui lòng liên hệ quản trị viên để được cấp tài khoản.</Alert>
            </Shell>
        );
    return (
        <Shell title="Đăng ký thí sinh">
            <form onSubmit={submit} className="space-y-4">
                {err && <Alert kind="error">{err}</Alert>}
                <div>
                    <label className="label" htmlFor="n">
                        Họ và tên
                    </label>
                    <input id="n" className="input" value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} required maxLength={80} />
                </div>
                <div>
                    <label className="label" htmlFor="u">
                        Tên đăng nhập
                    </label>
                    <input
                        id="u"
                        className="input"
                        autoComplete="username"
                        value={f.username}
                        onChange={(e) => setF({ ...f, username: e.target.value })}
                        required
                        pattern="[A-Za-z0-9_.\-]{3,32}"
                        title="3–32 ký tự: chữ không dấu, số, dấu chấm, gạch dưới, gạch ngang"
                    />
                    <p className="mt-1 text-xs text-slate-500">3–32 ký tự: chữ không dấu, số, “.”, “_”, “-”.</p>
                </div>
                <div>
                    <label className="label" htmlFor="p">
                        Mật khẩu
                    </label>
                    <input id="p" type="password" className="input" autoComplete="new-password" minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
                    <p className="mt-1 text-xs text-slate-500">Tối thiểu 8 ký tự.</p>
                </div>
                <div>
                    <label className="label" htmlFor="c">
                        Nhập lại mật khẩu
                    </label>
                    <input id="c" type="password" className="input" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} required />
                </div>
                <button className="btn-primary w-full" disabled={busy}>
                    {busy ? 'Đang tạo tài khoản…' : 'Đăng ký'}
                </button>
                <p className="text-center text-sm text-slate-600">
                    Đã có tài khoản?{' '}
                    <Link to="/dang-nhap" className="font-medium text-brand-700 hover:underline">
                        Đăng nhập
                    </Link>
                </p>
            </form>
        </Shell>
    );
}
