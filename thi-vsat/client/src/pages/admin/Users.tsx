import { useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import type { Role } from '@shared/types.ts';
import { errorMessage, get, patch, post } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { useAuth } from '../../lib/auth.tsx';
import { fmtDateTime } from '../../lib/format.ts';
import { PageHeader } from '../../components/layouts.tsx';
import { Alert, ErrorBox, Modal, PageLoading } from '../../components/ui.tsx';
import { useToast } from '../../components/toast.tsx';

interface U {
    id: string;
    username: string;
    displayName: string;
    role: Role;
    disabled: boolean;
    createdAt: number;
    lastLoginAt: number | null;
    attemptCount: number;
}

export default function UsersPage() {
    const { user: me } = useAuth();
    const toast = useToast();
    const { data, error, loading, reload } = useAsync((s) => get<{ users: U[] }>('/api/admin/users', s), []);
    const [open, setOpen] = useState(false);
    const [f, setF] = useState({ username: '', displayName: '', password: '', role: 'candidate' as Role });
    const [err, setErr] = useState('');
    const [q, setQ] = useState('');

    const create = async (e: FormEvent) => {
        e.preventDefault();
        setErr('');
        try {
            await post('/api/admin/users', { ...f, username: f.username.trim().toLowerCase() });
            setOpen(false);
            setF({ username: '', displayName: '', password: '', role: 'candidate' });
            toast('Đã tạo tài khoản.');
            void reload(true);
        } catch (e) {
            setErr(errorMessage(e));
        }
    };
    const update = async (u: U, body: Record<string, unknown>, msg: string) => {
        if (body.role === 'admin' && !confirm(`Cấp quyền quản trị cho "${u.username}"? Người này sẽ xem được đáp án và sửa được mọi đề.`)) return;
        try {
            await patch(`/api/admin/users/${u.id}`, body);
            toast(msg);
            void reload(true);
        } catch (e) {
            toast(errorMessage(e), 'error');
        }
    };
    const list = (data?.users ?? []).filter((u) => !q || `${u.username} ${u.displayName}`.toLowerCase().includes(q.toLowerCase()));

    return (
        <div className="mx-auto max-w-6xl">
            <PageHeader
                title="Người dùng"
                actions={
                    <button className="btn-primary" onClick={() => setOpen(true)}>
                        <UserPlus className="size-4" /> Tạo tài khoản
                    </button>
                }
            />
            <input className="input mb-4 max-w-sm" placeholder="Tìm theo tên đăng nhập, họ tên…" value={q} onChange={(e) => setQ(e.target.value)} />
            {loading ? (
                <PageLoading />
            ) : error ? (
                <ErrorBox message={error} onRetry={() => reload()} />
            ) : (
                <div className="card overflow-x-auto">
                    <table className="table-basic">
                        <thead>
                            <tr>
                                <th>Người dùng</th>
                                <th>Vai trò</th>
                                <th className="hidden md:table-cell">Đăng nhập gần nhất</th>
                                <th className="hidden sm:table-cell text-right">Lượt thi</th>
                                <th className="text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {list.map((u) => (
                                <tr key={u.id} className={u.disabled ? 'opacity-60' : ''}>
                                    <td>
                                        <div className="font-medium text-slate-800">{u.displayName}</div>
                                        <div className="text-xs text-slate-500">
                                            {u.username} · tạo {fmtDateTime(u.createdAt)}
                                        </div>
                                    </td>
                                    <td>
                                        <span className={u.role === 'admin' ? 'badge border-navy-200 bg-navy-50 text-navy-800' : 'badge border-slate-200 bg-white text-slate-600'}>{u.role === 'admin' ? 'Quản trị' : 'Thí sinh'}</span>
                                        {u.disabled && <span className="badge ml-1 border-red-200 bg-red-50 text-red-700">Đã khoá</span>}
                                    </td>
                                    <td className="hidden text-slate-600 md:table-cell">{fmtDateTime(u.lastLoginAt)}</td>
                                    <td className="hidden text-right tabular-nums sm:table-cell">{u.attemptCount}</td>
                                    <td className="text-right whitespace-nowrap">
                                        {u.id !== me?.id && (
                                            <div className="inline-flex gap-1">
                                                <button className="btn-ghost btn-sm" onClick={() => update(u, { role: u.role === 'admin' ? 'candidate' : 'admin' }, 'Đã đổi vai trò.')}>
                                                    {u.role === 'admin' ? 'Hạ thành thí sinh' : 'Cấp quyền quản trị'}
                                                </button>
                                                <button className={u.disabled ? 'btn-secondary btn-sm' : 'btn-danger-outline btn-sm'} onClick={() => update(u, { disabled: !u.disabled }, u.disabled ? 'Đã mở khoá.' : 'Đã khoá tài khoản.')}>
                                                    {u.disabled ? 'Mở khoá' : 'Khoá'}
                                                </button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <Modal
                open={open}
                onClose={() => setOpen(false)}
                title="Tạo tài khoản"
                footer={
                    <>
                        <button className="btn-secondary" onClick={() => setOpen(false)}>
                            Huỷ
                        </button>
                        <button className="btn-primary" form="new-user">
                            Tạo
                        </button>
                    </>
                }
            >
                <form id="new-user" onSubmit={create} className="space-y-3">
                    {err && <Alert kind="error">{err}</Alert>}
                    <div>
                        <label className="label">Họ và tên</label>
                        <input className="input" required value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} />
                    </div>
                    <div>
                        <label className="label">Tên đăng nhập</label>
                        <input className="input" required pattern="[A-Za-z0-9_.\-]{3,32}" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} />
                    </div>
                    <div>
                        <label className="label">Mật khẩu (tối thiểu 8 ký tự)</label>
                        <input className="input" type="password" autoComplete="new-password" required minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
                    </div>
                    <div>
                        <label className="label">Vai trò</label>
                        <select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
                            <option value="candidate">Thí sinh</option>
                            <option value="admin">Quản trị viên</option>
                        </select>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
