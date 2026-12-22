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

/** đầu hộp thoại: tên, một dòng giải thích, nút đóng */
export function ModalHead({ title, sub, onClose }: { title: string; sub?: React.ReactNode; onClose: () => void }) {
    return (
        <header className="modal-head">
            <div>
                <h2>{title}</h2>
                {sub && <p>{sub}</p>}
            </div>
            <button className="icon-btn" onClick={onClose} aria-label="Đóng" title="Đóng (Esc)">
                <Icon name="x" />
            </button>
        </header>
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
        <Modal onClose={close} label={confirm.title} className="small">
            <h2>{confirm.title}</h2>
            <p className="modal-text">{confirm.text}</p>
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
        <Modal onClose={close} label={ask.title} className="small">
            <h2>{ask.title}</h2>
            <form
                className="ask-form"
                onSubmit={(e) => {
                    e.preventDefault();
                    ok();
                }}
            >
                {ask.fields.map((f, i) => (
                    <label key={f.key}>
                        {f.label}
                        <input ref={i === 0 ? first : undefined} className="input mono" value={vals[f.key] ?? ''} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
                        {f.hint && <small>{f.hint}</small>}
                    </label>
                ))}
                <p className="hint">
                    Nhập số, biểu thức như <span className="mono">sqrt(2)</span>, <span className="mono">3/2</span>, <span className="mono">2*pi</span>, hoặc tên tham số.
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

/** [phím, việc]; các phím trong một dòng cách nhau bằng dấu | */
const SHORTCUTS: [string, string][] = [
    ['Ctrl K', 'Hộp lệnh nhanh: tìm công cụ, hình, lệnh'],
    ['Ctrl Z', 'Hoàn tác'],
    ['Ctrl Shift Z|Ctrl Y', 'Làm lại'],
    ['Ctrl S', 'Lưu ngay'],
    ['Esc', 'Huỷ công cụ, bỏ chọn'],
    ['Delete', 'Xoá đối tượng đang chọn'],
    ['Enter', 'Xong khi công cụ chọn nhiều đối tượng'],
    ['V|P|S|M', 'Chọn, điểm, đoạn thẳng, trung điểm'],
    ['H', 'Ẩn hoặc hiện đối tượng đang chọn'],
    ['F', 'Căn khung toàn bộ hình'],
    ['1|…|6', 'Sáu góc nhìn chuẩn'],
    ['O', 'Chiếu song song hoặc phối cảnh'],
    ['G|X', 'Lưới, trục tọa độ'],
    ['?', 'Mở bảng này']
];

const GESTURES: [string, string, string][] = [
    ['orbit', 'Kéo trên nền', 'xoay hình'],
    ['move', 'Chuột phải, Shift + kéo, hoặc hai ngón', 'di chuyển hình'],
    ['zoom-in', 'Cuộn chuột hoặc chụm hai ngón', 'phóng to, thu nhỏ'],
    ['circle-dot', 'Kéo một điểm', 'điểm chạy theo ràng buộc của đề'],
    ['pyramid', 'Kéo đỉnh chóp hoặc đỉnh trên của lăng trụ', 'đổi chiều cao'],
    ['maximize', 'Nhấn đúp vào nền', 'căn khung toàn bộ hình']
];

export function HelpDialog() {
    const open = useApp((s) => s.helpOpen);
    const set = useApp((s) => s.set);
    if (!open) return null;
    const close = () => set({ helpOpen: false });
    return (
        <Modal onClose={close} label="Trợ giúp" className="help-modal">
            <ModalHead title="Thao tác và phím tắt" sub="Trên máy Mac, dùng ⌘ thay cho Ctrl." onClose={close} />
            <div className="help-grid scroll-y">
                <section>
                    <h3>Chuột và cảm ứng</h3>
                    <ul className="help-list">
                        {GESTURES.map(([icon, how, what]) => (
                            <li key={how}>
                                <Icon name={icon} size={18} />
                                <span>
                                    <b>{how}</b>: {what}
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
                <section>
                    <h3>Bàn phím</h3>
                    <dl className="help-keys">
                        {SHORTCUTS.map(([k, v]) => (
                            <div key={k}>
                                <dt>
                                    {k.split('|').map((x) => (x === '…' ? <span key={x}>…</span> : <span key={x} className="kbd">{x}</span>))}
                                </dt>
                                <dd>{v}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            </div>
        </Modal>
    );
}
