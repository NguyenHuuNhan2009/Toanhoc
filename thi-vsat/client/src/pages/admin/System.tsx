import { CheckCircle2, XCircle } from 'lucide-react';
import { get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { PageHeader } from '../../components/layouts.tsx';
import { Alert, ErrorBox, PageLoading } from '../../components/ui.tsx';

interface SystemInfo {
    database: string;
    ocr: { enabled: boolean; engine: string; languages: string[]; ready: boolean; missingLanguages: string[]; note: string };
    libreoffice: { available: boolean; path: string | null };
    uploadMaxMb: number;
    registrationOpen: boolean;
    node: string;
}

function Row({ k, ok, children }: { k: string; ok?: boolean; children: React.ReactNode }) {
    return (
        <tr>
            <th className="w-56 bg-white! align-top font-medium! text-slate-600!">{k}</th>
            <td>
                <span className="inline-flex items-start gap-2">
                    {ok !== undefined && (ok ? <CheckCircle2 className="mt-0.5 size-4 text-emerald-600" /> : <XCircle className="mt-0.5 size-4 text-red-600" />)}
                    <span>{children}</span>
                </span>
            </td>
        </tr>
    );
}

export default function SystemPage() {
    const { data, error, loading, reload } = useAsync((s) => get<SystemInfo>('/api/admin/system', s), []);
    if (loading) return <PageLoading />;
    if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
    const d = data!;
    return (
        <div className="mx-auto max-w-4xl">
            <PageHeader title="Hệ thống" subtitle="Trạng thái các thành phần dùng để nhận diện đề và lưu trữ." />
            <div className="card overflow-hidden">
                <table className="table-basic">
                    <tbody>
                        <Row k="Cơ sở dữ liệu" ok>
                            {d.database}
                        </Row>
                        <Row k="OCR (đọc PDF scan / ảnh)" ok={d.ocr.ready}>
                            {d.ocr.enabled ? (d.ocr.ready ? `${d.ocr.engine} · ngôn ngữ: ${d.ocr.languages.join(', ')}` : `Thiếu dữ liệu ngôn ngữ: ${d.ocr.missingLanguages.join(', ')}`) : 'Đang tắt (OCR_ENABLED=false)'}
                            <div className="mt-1 text-xs text-slate-500">{d.ocr.note}</div>
                        </Row>
                        <Row k="LibreOffice (đổi công thức MathType WMF/EMF)" ok={d.libreoffice.available}>
                            {d.libreoffice.available ? d.libreoffice.path : 'Chưa cài. Công thức MathType dạng ảnh WMF/EMF trong DOCX sẽ được đánh dấu “cần nhập lại”.'}
                        </Row>
                        <Row k="Dung lượng file tối đa">{d.uploadMaxMb} MB (UPLOAD_MAX_MB)</Row>
                        <Row k="Thí sinh tự đăng ký">{d.registrationOpen ? 'Đang mở' : 'Đang tắt'} (REGISTRATION_OPEN)</Row>
                        <Row k="Node.js">{d.node}</Row>
                    </tbody>
                </table>
            </div>
            <Alert kind="info" className="mt-4" title="Nhận diện bằng AI">
                Hệ thống không gửi đề thi tới dịch vụ AI bên ngoài. Việc tách câu hỏi và đáp án dùng bộ quy tắc trên máy chủ; mọi đáp án đều phải được quản trị viên xác nhận trước khi xuất bản.
            </Alert>
        </div>
    );
}
