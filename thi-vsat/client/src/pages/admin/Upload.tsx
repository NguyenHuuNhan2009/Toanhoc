// Tải file đề: kéo-thả hoặc chọn file; hiện tên, dung lượng, loại; thanh tiến trình; huỷ / chọn lại.
import { useRef, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router';
import { FileText, FileUp, Image as ImageIcon, Info, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { CSRF_HEADERS, get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { cx, fmtBytes } from '../../lib/format.ts';
import { PageHeader } from '../../components/layouts.tsx';
import { Alert } from '../../components/ui.tsx';

const EXT: Record<string, string> = {
    pdf: 'PDF',
    docx: 'Word (DOCX)',
    doc: 'Word 97–2003 (DOC)',
    txt: 'Văn bản (TXT)',
    json: 'JSON',
    png: 'Ảnh PNG',
    jpg: 'Ảnh JPG',
    jpeg: 'Ảnh JPEG',
    webp: 'Ảnh WEBP'
};
const ACCEPT = Object.keys(EXT).map((e) => `.${e}`).join(',');
type Slot = 'exam' | 'answer' | 'solution';

const SLOT_INFO: Record<Slot, { title: string; hint: string; required?: boolean }> = {
    exam: { title: 'File đề thi', hint: 'Bắt buộc. Có thể gồm cả đáp án / lời giải ở cuối file.', required: true },
    answer: { title: 'File đáp án riêng', hint: 'Không bắt buộc. Bảng đáp án dạng “1.A 2.B…”, bảng Word hoặc JSON.' },
    solution: { title: 'File lời giải', hint: 'Không bắt buộc. Lời giải từng câu (“Câu 1 … Chọn B”).' }
};

function extOf(name: string) {
    const i = name.lastIndexOf('.');
    return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

export default function UploadPage() {
    const nav = useNavigate();
    const sys = useAsync((s) => get<{ uploadMaxMb: number; ocr: { ready: boolean; enabled: boolean } }>('/api/admin/system', s), []);
    const maxBytes = (sys.data?.uploadMaxMb ?? 25) * 1024 * 1024;
    const [files, setFiles] = useState<Partial<Record<Slot, File>>>({});
    const [errors, setErrors] = useState<Partial<Record<Slot, string>>>({});
    const [progress, setProgress] = useState<number | null>(null);
    const [serverErr, setServerErr] = useState('');
    const xhr = useRef<XMLHttpRequest | null>(null);

    const pick = (slot: Slot, f: File | undefined) => {
        setServerErr('');
        if (!f) return;
        const ext = extOf(f.name);
        let err = '';
        if (!EXT[ext]) err = `Định dạng “.${ext || '?'}” không được hỗ trợ.`;
        else if (f.size === 0) err = 'File rỗng.';
        else if (f.size > maxBytes) err = `File ${fmtBytes(f.size)} vượt quá giới hạn ${sys.data?.uploadMaxMb ?? 25} MB.`;
        setErrors((e) => ({ ...e, [slot]: err }));
        setFiles((x) => ({ ...x, [slot]: err ? undefined : f }));
    };

    const start = () => {
        if (!files.exam) return;
        setServerErr('');
        const fd = new FormData();
        for (const s of ['exam', 'answer', 'solution'] as Slot[]) if (files[s]) fd.append(s, files[s]!);
        const r = new XMLHttpRequest();
        xhr.current = r;
        r.open('POST', '/api/admin/imports');
        for (const [k, v] of Object.entries(CSRF_HEADERS)) r.setRequestHeader(k, v);
        r.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
        r.onload = () => {
            xhr.current = null;
            let data: { id?: string; error?: { message?: string } } = {};
            try {
                data = JSON.parse(r.responseText);
            } catch {
                /* bỏ qua */
            }
            if (r.status === 202 && data.id) nav(`/quan-tri/nhap/${data.id}`);
            else {
                setProgress(null);
                setServerErr(data.error?.message ?? `Tải lên thất bại (mã ${r.status}).`);
            }
        };
        r.onerror = () => {
            xhr.current = null;
            setProgress(null);
            setServerErr('Mất kết nối khi tải lên. Kiểm tra mạng rồi thử lại.');
        };
        r.onabort = () => {
            xhr.current = null;
            setProgress(null);
            setServerErr('Đã huỷ tải lên.');
        };
        setProgress(0);
        r.send(fd);
    };

    const uploading = progress !== null;
    return (
        <div className="mx-auto max-w-4xl">
            <PageHeader title="Tải đề lên" subtitle="Hệ thống đọc file, tách câu hỏi, phương án và đáp án, rồi tạo một đề nháp để bạn kiểm tra trước khi xuất bản." />
            <div className="grid gap-4">
                {(['exam', 'answer', 'solution'] as Slot[]).map((s) => (
                    <DropZone key={s} slot={s} file={files[s]} error={errors[s]} disabled={uploading} onPick={(f) => pick(s, f)} onClear={() => setFiles((x) => ({ ...x, [s]: undefined }))} />
                ))}
            </div>
            {serverErr && (
                <Alert kind="error" className="mt-4">
                    {serverErr}
                </Alert>
            )}
            {uploading && (
                <div className="card mt-4 p-4">
                    <div className="mb-2 flex items-center justify-between text-sm">
                        <span className="font-medium text-navy-900">{progress! < 100 ? 'Đang tải lên…' : 'Đã tải lên, máy chủ đang kiểm tra file…'}</span>
                        <span className="tabular-nums text-slate-600">{progress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${progress}%` }} />
                    </div>
                </div>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-3">
                {uploading ? (
                    <button className="btn-danger-outline" onClick={() => xhr.current?.abort()}>
                        <X className="size-4" /> Huỷ tải lên
                    </button>
                ) : (
                    <button className="btn-primary px-5" onClick={start} disabled={!files.exam}>
                        <Upload className="size-4" /> Tải lên và nhận diện
                    </button>
                )}
                <span className="text-xs text-slate-500">Tối đa {sys.data?.uploadMaxMb ?? 25} MB mỗi file. Chấp nhận PDF, DOCX, DOC, TXT, JSON, PNG, JPG, WEBP.</span>
            </div>
            <div className="card mt-8 p-5 text-sm text-slate-600">
                <div className="mb-2 flex items-center gap-2 font-semibold text-navy-900">
                    <Info className="size-4" /> Hệ thống làm gì với file của bạn
                </div>
                <ul className="list-disc space-y-1 pl-5">
                    <li>PDF có chữ được đọc trực tiếp; trang PDF scan và ảnh được nhận dạng chữ bằng OCR{sys.data && !sys.data.ocr.ready && <b className="text-red-700"> (OCR hiện chưa sẵn sàng — xem trang Hệ thống)</b>}.</li>
                    <li>Word: giữ công thức Equation (chuyển sang LaTeX), ảnh, bảng, đánh số tự động A. B. C. D.</li>
                    <li>Đáp án chỉ lấy từ bảng đáp án / file đáp án / lời giải có trong tài liệu. Hệ thống không tự giải để tạo đáp án; câu không tìm thấy đáp án được để trống và gắn cờ.</li>
                    <li>Công thức trong ảnh/PDF scan không tự chuyển thành LaTeX được — các câu này được đánh dấu để bạn nhập lại.</li>
                    <li>File gốc được lưu riêng trên máy chủ (không chạy, không công khai) để đối chiếu.</li>
                </ul>
            </div>
        </div>
    );
}

function DropZone({ slot, file, error, disabled, onPick, onClear }: { slot: Slot; file?: File; error?: string; disabled: boolean; onPick: (f: File | undefined) => void; onClear: () => void }) {
    const [over, setOver] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const info = SLOT_INFO[slot];
    const onDrop = (e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) onPick(e.dataTransfer.files?.[0]);
    };
    const ext = file ? extOf(file.name) : '';
    const isImg = ['png', 'jpg', 'jpeg', 'webp'].includes(ext);
    return (
        <div
            onDragOver={(e) => {
                e.preventDefault();
                if (!disabled) setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={onDrop}
            className={cx('card border-2 border-dashed p-4 transition-colors', over ? 'border-brand-500 bg-brand-50' : error ? 'border-red-300' : 'border-slate-200', slot !== 'exam' && !file && 'bg-slate-50/50')}
        >
            <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => (onPick(e.target.files?.[0]), (e.target.value = ''))} disabled={disabled} />
            <div className="flex flex-wrap items-center gap-4">
                <div className={cx('flex size-11 items-center justify-center rounded-lg', file ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-400')}>
                    {file ? isImg ? <ImageIcon className="size-5" /> : <FileText className="size-5" /> : <FileUp className="size-5" />}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="font-medium text-navy-900">
                        {info.title} {info.required && <span className="text-red-600">*</span>}
                    </div>
                    {file ? (
                        <div className="truncate text-sm text-slate-600">
                            <b className="font-medium">{file.name}</b> · {fmtBytes(file.size)} · {EXT[ext] ?? ext}
                        </div>
                    ) : (
                        <div className="text-sm text-slate-500">{info.hint}</div>
                    )}
                    {error && <div className="mt-1 text-sm text-red-700">{error}</div>}
                </div>
                <div className="flex gap-2">
                    {file ? (
                        <>
                            <button className="btn-secondary btn-sm" onClick={() => input.current?.click()} disabled={disabled}>
                                <RefreshCw className="size-3.5" /> Chọn lại
                            </button>
                            <button className="btn-ghost btn-sm" onClick={onClear} disabled={disabled} aria-label="Bỏ file">
                                <Trash2 className="size-3.5" />
                            </button>
                        </>
                    ) : (
                        <button className="btn-secondary btn-sm" onClick={() => input.current?.click()} disabled={disabled}>
                            Chọn file
                        </button>
                    )}
                </div>
            </div>
            {!file && <div className="mt-2 hidden text-center text-xs text-slate-400 sm:block">hoặc kéo-thả file vào đây</div>}
        </div>
    );
}
