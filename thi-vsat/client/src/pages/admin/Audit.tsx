import { get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { fmtDateTime } from '../../lib/format.ts';
import { PageHeader } from '../../components/layouts.tsx';
import { ErrorBox, PageLoading } from '../../components/ui.tsx';

interface Log {
    id: string;
    actor: string;
    action: string;
    targetType: string;
    targetId: string;
    details: Record<string, unknown>;
    ip: string;
    at: number;
}

const ACTION: Record<string, string> = {
    'auth.login': 'Đăng nhập quản trị',
    'import.upload': 'Tải file đề',
    'import.done': 'Nhận diện đề xong',
    'import.failed': 'Nhận diện đề thất bại',
    'exam.hide': 'Ẩn đề',
    'exam.unhide': 'Hiện lại đề',
    'exam.archive': 'Lưu trữ đề',
    'exam.restore': 'Khôi phục đề',
    'exam.create': 'Tạo đề',
    'exam.update': 'Sửa thông tin đề',
    'exam.publish': 'Xuất bản đề',
    'exam.status': 'Đổi trạng thái đề',
    'exam.duplicate': 'Nhân bản đề',
    'exam.delete': 'Xoá đề',
    'question.create': 'Thêm câu hỏi',
    'question.update': 'Sửa câu hỏi',
    'question.delete': 'Xoá câu hỏi',
    'question.reorder': 'Sắp xếp câu hỏi',
    'question.bulk_score': 'Đặt điểm hàng loạt',
    'answer_key.update': 'Sửa đáp án',
    'answer_key.verify': 'Xác nhận đáp án',
    'answer_key.unverify': 'Bỏ xác nhận đáp án',
    'answer_key.verify_all': 'Xác nhận hàng loạt',
    'media.upload': 'Tải ảnh',
    'user.create': 'Tạo tài khoản',
    'user.update': 'Sửa tài khoản'
};

export default function AuditPage() {
    const { data, error, loading, reload } = useAsync((s) => get<{ logs: Log[] }>('/api/admin/audit?limit=300', s), []);
    return (
        <div className="mx-auto max-w-6xl">
            <PageHeader title="Nhật ký thao tác" subtitle="300 thao tác gần nhất của quản trị viên (tải đề, sửa đáp án, xuất bản…)." />
            {loading ? (
                <PageLoading />
            ) : error ? (
                <ErrorBox message={error} onRetry={() => reload()} />
            ) : (
                <div className="card overflow-x-auto">
                    <table className="table-basic">
                        <thead>
                            <tr>
                                <th>Thời gian</th>
                                <th>Người thực hiện</th>
                                <th>Thao tác</th>
                                <th className="hidden md:table-cell">Chi tiết</th>
                                <th className="hidden lg:table-cell">IP</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data!.logs.map((l) => (
                                <tr key={l.id}>
                                    <td className="whitespace-nowrap text-slate-600">{fmtDateTime(l.at)}</td>
                                    <td>{l.actor}</td>
                                    <td>
                                        <div className="font-medium">{ACTION[l.action] ?? l.action}</div>
                                        {l.targetId && (
                                            <div className="text-xs text-slate-400">
                                                {l.targetType} {l.targetId.slice(0, 8)}
                                            </div>
                                        )}
                                    </td>
                                    <td className="hidden max-w-md md:table-cell">
                                        <code className="line-clamp-2 text-xs break-all text-slate-500">{Object.keys(l.details).length ? JSON.stringify(l.details) : ''}</code>
                                    </td>
                                    <td className="hidden text-xs text-slate-500 lg:table-cell">{l.ip}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
