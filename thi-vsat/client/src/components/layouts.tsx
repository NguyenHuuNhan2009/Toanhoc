import { useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { BarChart3, ClipboardList, FileUp, History, LayoutDashboard, LogOut, Menu, ScrollText, Server, Shield, Users, X, BookOpen } from 'lucide-react';
import { useAuth } from '../lib/auth.tsx';
import { cx } from '../lib/format.ts';
import { Logo } from './Logo.tsx';
import { PageLoading } from './ui.tsx';
import type { Role } from '@shared/types.ts';

export function RequireAuth({ role, children }: { role?: Role; children: ReactNode }) {
    const { user, loading } = useAuth();
    const loc = useLocation();
    if (loading) return <PageLoading />;
    if (!user) return <Navigate to={`/dang-nhap?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
    if (role && user.role !== role)
        return (
            <div className="mx-auto max-w-lg px-4 py-16 text-center">
                <Shield className="mx-auto size-10 text-slate-400" />
                <h1 className="mt-3 text-lg font-semibold text-navy-900">Không có quyền truy cập</h1>
                <p className="mt-1 text-sm text-slate-600">Trang này chỉ dành cho {role === 'admin' ? 'quản trị viên' : 'thí sinh'}.</p>
                <Link to="/" className="btn-secondary mt-5">
                    Về ngân hàng đề
                </Link>
            </div>
        );
    return <>{children}</>;
}

function UserMenu() {
    const { user, logout } = useAuth();
    const nav = useNavigate();
    if (!user)
        return (
            <div className="flex items-center gap-2">
                <Link to="/dang-nhap" className="btn-secondary btn-sm">
                    Đăng nhập
                </Link>
                <Link to="/dang-ky" className="btn-primary btn-sm hidden sm:inline-flex">
                    Đăng ký
                </Link>
            </div>
        );
    return (
        <div className="flex items-center gap-3">
            <div className="hidden text-right leading-tight sm:block">
                <div className="text-sm font-medium text-slate-800">{user.displayName}</div>
                <div className="text-xs text-slate-500">{user.role === 'admin' ? 'Quản trị viên' : 'Thí sinh'} · {user.username}</div>
            </div>
            <button
                className="btn-ghost btn-sm"
                onClick={async () => {
                    await logout();
                    nav('/');
                }}
                title="Đăng xuất"
            >
                <LogOut className="size-4" />
                <span className="hidden md:inline">Đăng xuất</span>
            </button>
        </div>
    );
}

export function SiteLayout() {
    const { user } = useAuth();
    const link = ({ isActive }: { isActive: boolean }) => cx('rounded-md px-3 py-1.5 text-sm font-medium', isActive ? 'bg-navy-50 text-navy-900' : 'text-slate-600 hover:text-navy-900');
    return (
        <div className="flex min-h-screen flex-col">
            <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
                <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
                    <Link to="/" aria-label="Trang chủ">
                        <Logo />
                    </Link>
                    <nav className="ml-2 flex items-center gap-1">
                        <NavLink to="/" end className={link}>
                            <span className="hidden sm:inline">Ngân hàng đề</span>
                            <BookOpen className="size-4 sm:hidden" aria-label="Ngân hàng đề" />
                        </NavLink>
                        {user?.role === 'candidate' && (
                            <NavLink to="/lich-su" className={link}>
                                <span className="hidden sm:inline">Lịch sử làm bài</span>
                                <History className="size-4 sm:hidden" aria-label="Lịch sử làm bài" />
                            </NavLink>
                        )}
                        {user?.role === 'admin' && (
                            <NavLink to="/quan-tri" className={link}>
                                Quản trị
                            </NavLink>
                        )}
                    </nav>
                    <div className="ml-auto">
                        <UserMenu />
                    </div>
                </div>
            </header>
            <main className="flex-1">
                <Outlet />
            </main>
            <footer className="border-t border-slate-200 bg-white">
                <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:justify-between">
                    <span>Hệ thống thi thử Toán trên máy tính — mô phỏng hình thức thi đánh giá năng lực.</span>
                    <span>Đề thi do quản trị viên của hệ thống tải lên và kiểm duyệt.</span>
                </div>
            </footer>
        </div>
    );
}

const ADMIN_NAV = [
    { to: '/quan-tri', label: 'Tổng quan', icon: LayoutDashboard, end: true },
    { to: '/quan-tri/de-thi', label: 'Ngân hàng đề', icon: ClipboardList },
    { to: '/quan-tri/tai-de', label: 'Tải đề lên', icon: FileUp },
    { to: '/quan-tri/ket-qua', label: 'Kết quả thi', icon: BarChart3 },
    { to: '/quan-tri/nguoi-dung', label: 'Người dùng', icon: Users },
    { to: '/quan-tri/nhat-ky', label: 'Nhật ký thao tác', icon: ScrollText },
    { to: '/quan-tri/he-thong', label: 'Hệ thống', icon: Server }
];

export function AdminLayout() {
    const [open, setOpen] = useState(false);
    const loc = useLocation();
    const nav = (
        <nav className="flex flex-col gap-0.5 p-3">
            {ADMIN_NAV.map((n) => (
                <NavLink
                    key={n.to}
                    to={n.to}
                    end={n.end}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) => cx('flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium', isActive ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900')}
                >
                    <n.icon className="size-4" />
                    {n.label}
                </NavLink>
            ))}
            <Link to="/" className="mt-3 flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-slate-500 hover:bg-slate-100">
                <BookOpen className="size-4" /> Trang thí sinh
            </Link>
        </nav>
    );
    return (
        <RequireAuth role="admin">
            <div className="flex min-h-screen">
                <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-slate-200 bg-white lg:block">
                    <div className="flex h-16 items-center border-b border-slate-200 px-4">
                        <Link to="/quan-tri">
                            <Logo />
                        </Link>
                    </div>
                    {nav}
                </aside>
                {open && (
                    <div className="fixed inset-0 z-40 lg:hidden">
                        <div className="absolute inset-0 bg-navy-950/40" onClick={() => setOpen(false)} />
                        <aside className="absolute inset-y-0 left-0 w-64 bg-white shadow-pop">
                            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
                                <Logo />
                                <button className="btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label="Đóng menu">
                                    <X className="size-5" />
                                </button>
                            </div>
                            {nav}
                        </aside>
                    </div>
                )}
                <div className="flex min-w-0 flex-1 flex-col">
                    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur">
                        <button className="btn-ghost btn-sm lg:hidden" onClick={() => setOpen(true)} aria-label="Mở menu">
                            <Menu className="size-5" />
                        </button>
                        <div className="text-sm font-medium text-slate-500">{ADMIN_NAV.find((n) => (n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to)))?.label ?? 'Quản trị'}</div>
                        <div className="ml-auto">
                            <UserMenu />
                        </div>
                    </header>
                    <main className="min-w-0 flex-1 px-4 py-6 lg:px-8">
                        <Outlet />
                    </main>
                </div>
            </div>
        </RequireAuth>
    );
}

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
    return (
        <div className="mb-6">
            {back && <div className="mb-2 text-sm">{back}</div>}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h1 className="text-xl font-semibold text-navy-900 sm:text-2xl">{title}</h1>
                    {subtitle && <div className="mt-1 text-sm text-slate-500">{subtitle}</div>}
                </div>
                {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
            </div>
        </div>
    );
}
