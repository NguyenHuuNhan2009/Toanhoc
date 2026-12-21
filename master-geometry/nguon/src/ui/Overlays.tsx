// Lớp phủ toàn cục: thông báo, hộp xác nhận, hộp nhập giá trị cho công cụ, trợ giúp phím tắt.

import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/store';
import { Icon } from './icons';

export function Toasts() {
    const toasts = useApp((s) => s.toasts);
    const dismiss = useApp((s) => s.dismissToast);
    return (
        <div className="toasts" role="status" aria-live="polite">
            {toasts.map((t) => (
                <div key={t.id} className={`toast ${t.kind}`} onClick={() => dismiss(t.id)}>
                    <Icon className="ic" size={16} name={t.kind === 'ok' ? 'circle-check' : t.kind === 'error' || t.kind === 'warn' ? 'triangle-alert' : 'info'} />
                    <span>{t.text}</span>
                </div>
            ))}
        </div>
    );
}

export function Modal({ children, onClose, className, label }: { children: React.ReactNode; onClose: () => void; className?: string; label: string }) {
    useEffect(() => {
        const k = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
            }
        };
        window.addEventListener('keydown', k, true);
        return () => window.removeEventListener('keydown', k, true);
    }, [onClose]);
    return (
        <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className={`modal ${className ?? ''}`} role="dialog" aria-modal="true" aria-label={label}>
                {children}
            </div>
        </div>
    );
}

export function ConfirmDialog() {
    const confirm = useApp((s) => s.confirm);
    const set = useApp((s) => s.set);
    const okRef = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (confirm) setTimeout(() => okRef.current?.focus(), 30);
    }, [confirm]);
    if (!confirm) return null;
    const close = () => set({ confirm: null });
    return (
        <Modal onClose={close} label={confirm.title}>
            <h3>{confirm.title}</h3>
            <p style={{ margin: 0, color: 'var(--text-2)', fontSize: 14, lineHeight: 1.55 }}>{confirm.text}</p>
            <div className="actions">
                <button className="btn ghost" onClick={close}>
                    Huỷ
                </button>
                <button
                    ref={okRef}
                    className={`btn ${confirm.danger ? 'danger' : 'primary'}`}
                    onClick={() => {
                        close();
                        confirm.onOk();
                    }}
                >
                    {confirm.ok}
                </button>
            </div>
        </Modal>
    );
}

export function AskDialog() {
    const ask = useApp((s) => s.ask);
    const set = useApp((s) => s.set);
    const [vals, setVals] = useState<Record<string, string>>({});
    const first = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (ask) {
            setVals(Object.fromEntries(ask.fields.map((f) => [f.key, f.def])));
            setTimeout(() => first.current?.select(), 30);
        }
    }, [ask]);
    if (!ask) return null;
    const close = () => set({ ask: null, picks: [] });
    const ok = () => {
        const v = { ...vals };
        set({ ask: null });
        ask.onOk(v);
    };
    return (
        <Modal onClose={close} label={ask.title}>
            <h3>{ask.title}</h3>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    ok();
                }}
                style={{ display: 'grid', gap: 10, marginTop: 6 }}
            >
                {ask.fields.map((f, i) => (
                    <label key={f.key} style={{ display: 'grid', gap: 4, fontSize: 13, color: 'var(--text-2)' }}>
                        {f.label}
                        <input ref={i === 0 ? first : undefined} className="input mono" value={vals[f.key] ?? ''} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
                        {f.hint && <small className="muted">{f.hint}</small>}
                    </label>
                ))}
                <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                    Nhập số hoặc biểu thức: <span className="mono">sqrt(2)</span>, <span className="mono">3/2</span>, <span className="mono">2*pi</span>, hoặc tên tham số.
                </p>
                <div className="actions">
                    <button type="button" className="btn ghost" onClick={close}>
                        Huỷ
                    </button>
                    <button type="submit" className="btn primary">
                        Tạo
                    </button>
                </div>
            </form>
        </Modal>
    );
}

const SHORTCUTS: [string, string][] = [
    ['Ctrl/⌘ + K', 'Hộp lệnh nhanh (tìm công cụ, hình, lệnh)'],
    ['Ctrl/⌘ + Z', 'Hoàn tác'],
    ['Ctrl/⌘ + Shift + Z · Ctrl + Y', 'Làm lại'],
    ['Ctrl/⌘ + S', 'Lưu ngay'],
    ['Esc', 'Huỷ công cụ / bỏ chọn'],
    ['Delete · Backspace', 'Xoá đối tượng đang chọn'],
    ['Enter', 'Kết thúc công cụ chọn nhiều đối tượng'],
    ['V · P · S · M', 'Chọn · Điểm · Đoạn thẳng · Trung điểm'],
    ['F', 'Căn khung toàn bộ hình'],
    ['1 – 6', 'Góc nhìn chuẩn: SGK, trước, cạnh, trên, trục đo, thấp'],
    ['O', 'Bật/tắt chiếu song song ↔ phối cảnh'],
    ['G · X', 'Bật/tắt lưới · trục tọa độ'],
    ['H', 'Ẩn/hiện đối tượng đang chọn'],
    ['?', 'Bảng phím tắt này']
];

export function HelpDialog() {
    const open = useApp((s) => s.helpOpen);
    const set = useApp((s) => s.set);
    if (!open) return null;
    const close = () => set({ helpOpen: false });
    return (
        <Modal onClose={close} label="Trợ giúp" className="help-modal">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h3>Phím tắt & thao tác</h3>
                <button className="icon-btn" onClick={close} aria-label="Đóng">
                    <Icon name="x" />
                </button>
            </div>
            <div className="scroll-y" style={{ minHeight: 0 }}>
                <div className="group" style={{ marginTop: 4 }}>
                    <div className="gh">
                        <b>Chuột / cảm ứng</b>
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7, color: 'var(--text-2)' }}>
                        <li>Kéo nền: xoay hình · Chuột phải / Shift + kéo / hai ngón: di chuyển</li>
                        <li>Cuộn / chụm hai ngón: phóng to – thu nhỏ quanh con trỏ</li>
                        <li>Kéo điểm: di chuyển theo ràng buộc (Shift: kéo theo phương thẳng đứng)</li>
                        <li>Kéo đỉnh S của chóp / đỉnh trên của lăng trụ: đổi chiều cao</li>
                        <li>Nhấn đúp vào nền: căn khung toàn bộ hình</li>
                    </ul>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <tbody>
                        {SHORTCUTS.map(([k, v]) => (
                            <tr key={k} style={{ borderBottom: '1px dashed var(--line)' }}>
                                <td style={{ padding: '6px 8px 6px 0', whiteSpace: 'nowrap' }}>
                                    <span className="kbd">{k}</span>
                                </td>
                                <td style={{ padding: '6px 0', color: 'var(--text-2)' }}>{v}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Modal>
    );
}
