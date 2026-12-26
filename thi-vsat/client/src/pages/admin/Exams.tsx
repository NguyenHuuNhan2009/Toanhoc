import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Archive, ArchiveRestore, Copy, Eye, EyeOff, FilePlus2, FileUp, MoreHorizontal, Pencil, Search, Trash2, ClipboardList } from 'lucide-react';
import type { AdminExamListItem, ExamStatus } from '@shared/types.ts';
import { errorMessage, del, get, post } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { fmtDateTime, fmtMinutes, fmtScore } from '../../lib/format.ts';
import { PageHeader } from '../../components/layouts.tsx';
import { EmptyState, ErrorBox, Modal, PageLoading } from '../../components/ui.tsx';
import { useToast } from '../../components/toast.tsx';
import { StatusBadge } from './common.tsx';

export default function ExamsPage() {
    const [sp, setSp] = useSearchParams();
    const nav = useNavigate();
    const toast = useToast();
    const status = sp.get('status') ?? '';
    const qParam = sp.get('q') ?? '';
    const [q, setQ] = useState(qParam);
    const { data, error, loading, reload } = useAsync((s) => get<{ exams: AdminExamListItem[] }>(`/api/admin/exams?${new URLSearchParams({ status, q: qParam })}`, s), [status, qParam]);
    const [menu, setMenu] = useState<string | null>(null);
    const [confirmDel, setConfirmDel] = useState<AdminExamListItem | null>(null);
    const [creating, setCreating] = useState(false);
    const [newTitle, setNewTitle] = useState('');

    const act = async (fn: () => Promise<unknown>, msg: string) => {
        setMenu(null);
        try {
            await fn();
            toast(msg);
            void reload(true);
        } catch (e) {
            toast(errorMessage(e), 'error');
        }
    };
    const setStatus = (e: AdminExamListItem, action: string, msg: string) => act(() => post(`/api/admin/exams/${e.id}/status`, { action }), msg);
    const duplicate = (e: AdminExamListItem) =>
        act(async () => {
            const r = await post<{ id: string }>(`/api/admin/exams/${e.id}/duplicate`);
            nav(`/quan-tri/de-thi/${r.id}`);
        }, 'Đã nhân bản đề (bản nháp, cần xác nhận lại đáp án).');
    const create = async () => {
        try {
            const r = await post<{ id: string }>('/api/admin/exams', { title: newTitle.trim() || 'Đề mới', subject: 'Toán' });
            nav(`/quan-tri/de-thi/${r.id}`);
        } catch (e) {
            toast(errorMessage(e), 'error');
        }
    };

    const tabs: { k: '' | ExamStatus; label: string }[] = [
        { k: '', label: 'Tất cả' },
        { k: 'draft', label: 'Bản nháp' },
        { k: 'published', label: 'Đã xuất bản' },
        { k: 'hidden', label: 'Đang ẩn' },
        { k: 'archived', label: 'Lưu trữ' }
    ];

    return (
        <div className="mx-auto max-w-6xl">
            <PageHeader
                title="Ngân hàng đề"
                actions={
                    <>
                        <button className="btn-secondary" onClick={() => setCreating(true)}>
                            <FilePlus2 className="size-4" /> Soạn đề trống
                        </button>
                        <Link to="/quan-tri/tai-de" className="btn-primary">
                            <FileUp className="size-4" /> Tải đề lên
                        </Link>
                    </>
                }
            />
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
                <div className="flex flex-wrap gap-1">
                    {tabs.map((t) => (
                        <button
                            key={t.k}
                            onClick={() => {
                                const n = new URLSearchParams(sp);
                                if (t.k) n.set('status', t.k);
                                else n.delete('status');
                                setSp(n, { replace: true });
                            }}
                            className={status === t.k ? 'rounded-md bg-navy-900 px-3 py-1.5 text-sm font-medium text-white' : 'rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100'}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
                <form
                    className="relative md:ml-auto md:w-72"
                    onSubmit={(e) => {
                        e.preventDefault();
                        const n = new URLSearchParams(sp);
                        if (q.trim()) n.set('q', q.trim());
                        else n.delete('q');
                        setSp(n, { replace: true });
                    }}
                >
                    <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-400" />
                    <input className="input pl-9" placeholder="Tìm tên đề, mã đề (Enter)" value={q} onChange={(e) => setQ(e.target.value)} />
                </form>
            </div>
            {loading ? (
                <PageLoading />
            ) : error ? (
                <ErrorBox message={error} onRetry={() => reload()} />
            ) : !data!.exams.length ? (
                <div className="card">
                    <EmptyState icon={<ClipboardList className="size-10" />} title="Chưa có đề nào">
                        Tải file đề (PDF, Word, ảnh, TXT, JSON) để hệ thống nhận diện câu hỏi và đáp án.
                    </EmptyState>
                </div>
            ) : (
                <div className="card overflow-visible">
                    <table className="table-basic">
                        <thead>
                            <tr>
                                <th>Đề thi</th>
                                <th className="hidden md:table-cell">Thông tin</th>
                                <th>Trạng thái</th>
                                <th className="hidden lg:table-cell">Cập nhật</th>
                                <th className="w-px" />
                            </tr>
                        </thead>
                        <tbody>
                            {data!.exams.map((e) => (
                                <tr key={e.id} className="hover:bg-slate-50">
                                    <td>
                                        <Link to={`/quan-tri/de-thi/${e.id}`} className="font-medium text-navy-900 hover:underline">
                                            {e.title}
                                        </Link>
                                        <div className="text-xs text-slate-500">{[e.subject, e.examCode && `Mã ${e.examCode}`].filter(Boolean).join(' · ')}</div>
                                    </td>
                                    <td className="hidden text-slate-600 md:table-cell">
                                        {e.totalQuestions} câu · {fmtScore(e.totalScore)} điểm · {fmtMinutes(e.durationSeconds)}
                                        <div className="text-xs text-slate-500">{e.attemptCount} lượt thi</div>
                                    </td>
                                    <td>
                                        <StatusBadge status={e.status} />
                                        {e.currentVersionNo && <div className="mt-1 text-xs text-slate-500">Phiên bản {e.currentVersionNo}</div>}
                                        {e.hasUnpublishedChanges && e.currentVersionNo && <div className="text-xs text-amber-700">Có thay đổi chưa xuất bản</div>}
                                    </td>
                                    <td className="hidden whitespace-nowrap text-slate-600 lg:table-cell">{fmtDateTime(e.updatedAt)}</td>
                                    <td className="relative text-right whitespace-nowrap">
                                        <Link to={`/quan-tri/de-thi/${e.id}`} className="btn-ghost btn-sm" title="Sửa">
                                            <Pencil className="size-4" />
                                        </Link>
                                        <button className="btn-ghost btn-sm" onClick={() => setMenu(menu === e.id ? null : e.id)} aria-label="Thao tác khác" aria-expanded={menu === e.id}>
                                            <MoreHorizontal className="size-4" />
                                        </button>
                                        {menu === e.id && (
                                            <>
                                                <div className="fixed inset-0 z-10" onClick={() => setMenu(null)} />
                                                <div className="absolute right-2 z-20 mt-1 w-56 rounded-md border border-slate-200 bg-white py-1 text-left shadow-pop">
                                                    <MenuItem icon={Eye} onClick={() => nav(`/quan-tri/de-thi/${e.id}/xem-truoc`)}>
                                                        Xem trước
                                                    </MenuItem>
                                                    <MenuItem icon={Copy} onClick={() => duplicate(e)}>
                                                        Nhân bản
                                                    </MenuItem>
                                                    {e.status === 'published' && (
                                                        <MenuItem icon={EyeOff} onClick={() => setStatus(e, 'hide', 'Đã ẩn đề khỏi ngân hàng đề của thí sinh.')}>
                                                            Ẩn khỏi thí sinh
                                                        </MenuItem>
                                                    )}
                                                    {e.status === 'hidden' && (
                                                        <MenuItem icon={Eye} onClick={() => setStatus(e, 'unhide', 'Đã hiện lại đề.')}>
                                                            Hiện lại
                                                        </MenuItem>
                                                    )}
                                                    {e.status !== 'archived' ? (
                                                        <MenuItem icon={Archive} onClick={() => setStatus(e, 'archive', 'Đã lưu trữ đề.')}>
                                                            Lưu trữ
                                                        </MenuItem>
                                                    ) : (
                                                        <MenuItem icon={ArchiveRestore} onClick={() => setStatus(e, 'restore', 'Đã khôi phục đề.')}>
                                                            Khôi phục
                                                        </MenuItem>
                                                    )}
                                                    <MenuItem icon={Trash2} danger onClick={() => (setMenu(null), setConfirmDel(e))}>
                                                        Xoá
                                                    </MenuItem>
                                                </div>
                                            </>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <Modal
                open={!!confirmDel}
                onClose={() => setConfirmDel(null)}
                title="Xoá đề thi"
                size="sm"
                footer={
                    <>
                        <button className="btn-secondary" onClick={() => setConfirmDel(null)}>
                            Huỷ
                        </button>
                        <button
                            className="btn-danger"
                            onClick={() => {
                                const e = confirmDel!;
                                setConfirmDel(null);
                                void act(() => del(`/api/admin/exams/${e.id}`), 'Đã xoá đề.');
                            }}
                        >
                            Xoá vĩnh viễn
                        </button>
                    </>
                }
            >
                <p className="text-sm text-slate-700">
                    Xoá đề “<b>{confirmDel?.title}</b>” cùng toàn bộ câu hỏi, đáp án và ảnh. Không thể hoàn tác.
                </p>
                {!!confirmDel?.attemptCount && <p className="mt-2 text-sm text-red-700">Đề đã có {confirmDel.attemptCount} lượt thi nên sẽ không xoá được — hãy ẩn hoặc lưu trữ để giữ kết quả của thí sinh.</p>}
            </Modal>
            <Modal
                open={creating}
                onClose={() => setCreating(false)}
                title="Soạn đề trống"
                size="sm"
                footer={
                    <>
                        <button className="btn-secondary" onClick={() => setCreating(false)}>
                            Huỷ
                        </button>
                        <button className="btn-primary" onClick={create}>
                            Tạo đề
                        </button>
                    </>
                }
            >
                <label className="label">Tên đề</label>
                <input className="input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Ví dụ: Đề thi thử số 1" data-autofocus />
            </Modal>
        </div>
    );
}

function MenuItem({ icon: Icon, children, onClick, danger }: { icon: typeof Eye; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
    return (
        <button onClick={onClick} className={danger ? 'flex w-full items-center gap-2.5 px-3 py-2 text-sm text-red-700 hover:bg-red-50' : 'flex w-full items-center gap-2.5 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50'}>
            <Icon className="size-4" /> {children}
        </button>
    );
}
