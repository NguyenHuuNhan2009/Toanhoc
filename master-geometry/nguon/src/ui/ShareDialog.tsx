// Hộp chia sẻ: liên kết chứa trọn hình (nén trong địa chỉ) + mã QR để học sinh quét bằng điện thoại.
// Không tải hình lên máy chủ nào; ai mở liên kết sẽ có một bản sao riêng để xoay, kéo, đo tiếp.

import qrcode from 'qrcode-generator';
import { useEffect, useMemo, useState } from 'react';
import { encodeShare, shareUrl } from '../persistence/share';
import { getApp, useApp } from '../store/store';
import { Icon } from './icons';
import { Modal } from './Overlays';

/** dung lượng tối đa của mã QR phiên bản 40 (byte, mức sửa lỗi L) */
const QR_MAX = 2953;

function qrPath(text: string): { n: number; d: string } | null {
    if (new TextEncoder().encode(text).length > QR_MAX) return null;
    const q = qrcode(0, text.length > 1400 ? 'L' : 'M');
    q.addData(text, 'Byte');
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) {
        let c = 0;
        while (c < n) {
            if (!q.isDark(r, c)) {
                c++;
                continue;
            }
            let e = c;
            while (e < n && q.isDark(r, e)) e++;
            d += `M${c} ${r}h${e - c}v1h${c - e}z`;
            c = e;
        }
    }
    return { n, d };
}

function QrSvg({ qr, size, label }: { qr: { n: number; d: string }; size: number | string; label: string }) {
    const m = 4;
    return (
        <svg className="qr" viewBox={`${-m} ${-m} ${qr.n + 2 * m} ${qr.n + 2 * m}`} width={size} height={size} role="img" aria-label={label} shapeRendering="crispEdges">
            <rect x={-m} y={-m} width={qr.n + 2 * m} height={qr.n + 2 * m} fill="#fff" />
            <path d={qr.d} fill="#101522" />
        </svg>
    );
}

export function ShareDialog() {
    const doc = useApp((s) => s.doc);
    const [url, setUrl] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [big, setBig] = useState(false);
    const close = () => getApp().set({ shareOpen: false });

    useEffect(() => {
        let live = true;
        void encodeShare(doc).then((t) => live && setUrl(shareUrl(t)));
        return () => {
            live = false;
        };
    }, [doc]);

    const qr = useMemo(() => (url ? qrPath(url) : null), [url]);

    const copy = async () => {
        if (!url) return;
        try {
            await navigator.clipboard.writeText(url);
        } catch {
            const ta = document.createElement('textarea');
            ta.value = url;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
        }
        setCopied(true);
        getApp().toast('Đã sao chép liên kết', 'ok');
        setTimeout(() => setCopied(false), 1800);
    };
    const nativeShare = async () => {
        if (!url) return;
        try {
            await navigator.share({ title: `${doc.name} · MASTER GEOMETRY 3D`, text: 'Mở hình không gian tương tác này:', url });
        } catch {
            /* người dùng huỷ */
        }
    };
    const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

    if (big && qr)
        return (
            <div className="qr-big" role="dialog" aria-modal="true" aria-label="Mã QR phóng to" onClick={() => setBig(false)}>
                <QrSvg qr={qr} size="min(78vh, 86vw)" label={`Mã QR mở hình ${doc.name}`} />
                <p>
                    <b>{doc.name}</b> — quét bằng camera điện thoại để mở hình · nhấn để đóng
                </p>
            </div>
        );

    return (
        <Modal onClose={close} label="Chia sẻ hình" className="share-modal">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h3>Chia sẻ hình</h3>
                <button className="icon-btn" onClick={close} aria-label="Đóng">
                    <Icon name="x" />
                </button>
            </div>
            <p className="muted" style={{ margin: '0 0 12px', fontSize: 13 }}>
                Ai mở liên kết hoặc quét mã sẽ thấy đúng hình này (kèm đề bài và các phép đo) và có bản riêng để xoay, kéo, đo tiếp.
            </p>
            <div className="share-qr">
                {!url ? (
                    <span className="spinner" />
                ) : qr ? (
                    <button className="qr-wrap" onClick={() => setBig(true)} title="Phóng to để chiếu lên bảng" aria-label="Phóng to mã QR">
                        <QrSvg qr={qr} size={232} label={`Mã QR mở hình ${doc.name}`} />
                        <span>
                            <Icon name="maximize-2" size={14} /> Phóng to để chiếu lên bảng
                        </span>
                    </button>
                ) : (
                    <p className="warn" style={{ margin: 0 }}>
                        Hình có quá nhiều đối tượng để vừa một mã QR — hãy gửi liên kết bên dưới.
                    </p>
                )}
            </div>
            <div className="share-link">
                <input readOnly value={url ?? ''} aria-label="Liên kết chia sẻ" onFocus={(e) => e.target.select()} />
                <button className="btn primary sm" onClick={() => void copy()} disabled={!url}>
                    <Icon name={copied ? 'check' : 'copy'} size={15} /> {copied ? 'Đã chép' : 'Sao chép'}
                </button>
            </div>
            <div className="actions" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="muted" style={{ fontSize: 12 }}>
                    <Icon name="lock" size={12} /> Hình nằm ngay trong liên kết ({url ? url.length.toLocaleString('vi-VN') : '…'} ký tự), không tải lên máy chủ nào.
                </span>
                {canShare && (
                    <button className="btn sm" onClick={() => void nativeShare()} disabled={!url}>
                        <Icon name="share-2" size={15} /> Gửi…
                    </button>
                )}
            </div>
        </Modal>
    );
}
