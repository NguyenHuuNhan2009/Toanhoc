// Thanh trên của Studio: quay lại thư viện, tên dự án, lưu, hoàn tác, chế độ hiển thị, góc nhìn, xuất, giao diện.

import { useEffect, useRef, useState } from 'react';
import { STANDARD_VIEWS } from '../../renderer-2d/camera';
import type { DisplayMode, HiddenStyle } from '../../renderer-2d/scene';
import { download, exportJSON, importJSONText, renameDoc, safeFileName, saveNow } from '../../store/actions';
import { getApp, useApp } from '../../store/store';
import { BrandMark } from '../Brand';
import { Icon } from '../icons';
import { viewportApi } from './Viewport';

const MODES: { k: DisplayMode; label: string; icon: string; hint: string }[] = [
    { k: 'sgk', label: 'SGK', icon: 'book-open', hint: 'Kiểu sách giáo khoa: nền trắng, nét đen, cạnh khuất nét đứt' },
    { k: 'glass', label: 'Kính', icon: 'gem', hint: 'Mặt trong suốt có đổ bóng nhẹ' },
    { k: 'solid', label: 'Đặc', icon: 'box', hint: 'Khối đặc, che khuất đầy đủ' },
    { k: 'wire', label: 'Khung', icon: 'grid-3x3', hint: 'Chỉ khung dây' }
];

function useClickAway(open: boolean, close: () => void) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const h = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close();
        window.addEventListener('pointerdown', h);
        return () => window.removeEventListener('pointerdown', h);
    }, [open, close]);
    return ref;
}

export async function exportPNG() {
    const st = getApp();
    const b = await viewportApi.current?.png(2);
    if (!b) return st.toast('Không xuất được ảnh', 'error');
    download(`${safeFileName(st.doc.name)}.png`, b, 'image/png');
    st.toast('Đã xuất ảnh PNG', 'ok');
}
export function exportSVG() {
    const st = getApp();
    const s = viewportApi.current?.svg();
    if (!s) return;
    download(`${safeFileName(st.doc.name)}.svg`, s, 'image/svg+xml');
    st.toast('Đã xuất ảnh vectơ SVG', 'ok');
}

export function TopBar() {
    const doc = useApp((s) => s.doc);
    const saveState = useApp((s) => s.saveState);
    const canUndo = useApp((s) => s.past.length > 0);
    const canRedo = useApp((s) => s.future.length > 0);
    const display = useApp((s) => s.display);
    const cam = useApp((s) => s.cam);
    const theme = useApp((s) => s.theme);
    const rightOpen = useApp((s) => s.rightOpen);
    const quality = useApp((s) => s.quality);
    const st = getApp();
    const [name, setName] = useState(doc.name);
    const [menu, setMenu] = useState<'view' | 'export' | 'more' | null>(null);
    const close = () => setMenu(null);
    const ref = useClickAway(!!menu, close);
    const file = useRef<HTMLInputElement>(null);
    useEffect(() => setName(doc.name), [doc.name]);

    const saveText = saveState === 'saved' ? 'Đã lưu' : saveState === 'saving' ? 'Đang lưu…' : saveState === 'dirty' ? 'Chưa lưu' : saveState === 'error' ? 'Lỗi lưu' : 'Chưa lưu';

    return (
        <header className="s-top" ref={ref}>
            <button className="icon-btn" title="Về thư viện hình" aria-label="Về thư viện hình" onClick={() => st.go('home')}>
                <Icon name="arrow-left" />
            </button>
            <span className="desktop-only" style={{ display: 'inline-flex' }}>
                <BrandMark size={28} />
            </span>
            <input
                className="name"
                value={name}
                aria-label="Tên dự án"
                onChange={(e) => setName(e.target.value)}
                onBlur={() => renameDoc(name)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    if (e.key === 'Escape') {
                        setName(doc.name);
                        (e.target as HTMLInputElement).blur();
                    }
                    e.stopPropagation();
                }}
            />
            <button className="save-pill desktop-only" title="Lưu ngay (Ctrl+S)" onClick={() => void saveNow()}>
                <span className={`dot-status ${saveState}`} />
                {saveText}
            </button>
            <span className="sep desktop-only" />
            {/* điện thoại: hai nút này nổi ở góc hình để thanh trên cùng đủ chỗ */}
            <div className={`undo-pair ${canUndo || canRedo ? '' : 'idle'}`}>
                <button className="icon-btn" disabled={!canUndo} onClick={() => st.undo()} title="Hoàn tác (Ctrl+Z)" aria-label="Hoàn tác">
                    <Icon name="undo-2" />
                </button>
                <button className="icon-btn" disabled={!canRedo} onClick={() => st.redo()} title="Làm lại (Ctrl+Shift+Z)" aria-label="Làm lại">
                    <Icon name="redo-2" />
                </button>
            </div>
            <span className="sep desktop-only" />
            <div className="seg desktop-only" role="radiogroup" aria-label="Chế độ hiển thị">
                {MODES.map((m) => (
                    <button key={m.k} className={display.mode === m.k ? 'on' : ''} onClick={() => st.setDisplay({ mode: m.k })} title={m.hint} role="radio" aria-checked={display.mode === m.k}>
                        <Icon name={m.icon} size={14} />
                        {m.label}
                    </button>
                ))}
            </div>
            <div className="grow" />
            <button className="btn sm present-btn" onClick={() => st.set({ presentOpen: true })} disabled={!doc.order.length} title="Trình chiếu lời giải: hình tự dựng từng bước kèm lời giải" aria-label="Trình chiếu lời giải">
                <Icon name="presentation" size={16} /> <span className="tl">Trình chiếu</span>
            </button>
            <button className="icon-btn" onClick={() => st.set({ shareOpen: true })} disabled={!doc.order.length} title="Chia sẻ bằng liên kết / mã QR" aria-label="Chia sẻ bằng liên kết hoặc mã QR">
                <Icon name="qr-code" />
            </button>
            <button className="btn ghost sm desktop-only" onClick={() => st.set({ commandOpen: true })} title="Hộp lệnh nhanh (Ctrl+K)">
                <Icon name="command" size={15} /> Lệnh <span className="kbd">Ctrl K</span>
            </button>
            <div style={{ position: 'relative' }}>
                <button className={`icon-btn ${menu === 'view' ? 'on' : ''}`} title="Góc nhìn & hiển thị" aria-label="Góc nhìn & hiển thị" onClick={() => setMenu(menu === 'view' ? null : 'view')}>
                    <Icon name="scan-eye" />
                </button>
                {menu === 'view' && (
                    <div className="menu-pop glass" style={{ width: 340 }}>
                        <div className="menu-h">Góc nhìn chuẩn</div>
                        <div className="view-grid">
                            {STANDARD_VIEWS.map((v, i) => (
                                <button
                                    key={v.key}
                                    className="chip"
                                    onClick={() => {
                                        st.setCam({ yaw: v.yaw, pitch: v.pitch });
                                        st.requestFit();
                                    }}
                                >
                                    <span className="kbd">{i + 1}</span> {v.label}
                                </button>
                            ))}
                        </div>
                        <div className="mobile-only">
                            <div className="menu-h">Chế độ hiển thị</div>
                            <div className="seg" style={{ display: 'flex', flexWrap: 'wrap' }}>
                                {MODES.map((m) => (
                                    <button key={m.k} className={display.mode === m.k ? 'on' : ''} onClick={() => st.setDisplay({ mode: m.k })}>
                                        {m.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="menu-h">Phép chiếu</div>
                        <div className="seg">
                            <button className={cam.ortho ? 'on' : ''} onClick={() => st.setCam({ ortho: true })}>
                                Song song
                            </button>
                            <button className={!cam.ortho ? 'on' : ''} onClick={() => st.setCam({ ortho: false })}>
                                Phối cảnh
                            </button>
                        </div>
                        <div className="menu-h">Cạnh khuất</div>
                        <div className="seg">
                            {(
                                [
                                    ['dash', 'Nét đứt'],
                                    ['hide', 'Ẩn'],
                                    ['solid', 'Nét liền']
                                ] as [HiddenStyle, string][]
                            ).map(([k, l]) => (
                                <button key={k} className={display.hidden === k ? 'on' : ''} onClick={() => st.setDisplay({ hidden: k })}>
                                    {l}
                                </button>
                            ))}
                        </div>
                        <div className="menu-h">Hiện</div>
                        {(
                            [
                                ['axes', 'Trục tọa độ Oxyz', 'X'],
                                ['grid', 'Lưới mặt Oxy (bắt điểm 0,25)', 'G'],
                                ['labels', 'Tên điểm', ''],
                                ['measures', 'Kết quả đo trên hình', '']
                            ] as const
                        ).map(([k, l, kb]) => (
                            <label key={k} className="menu-check">
                                <input type="checkbox" checked={!!display[k]} onChange={(e) => st.setDisplay({ [k]: e.target.checked })} />
                                <span>{l}</span>
                                {kb && <span className="kbd">{kb}</span>}
                            </label>
                        ))}
                        <div className="menu-h">Chất lượng kết xuất</div>
                        <div className="seg">
                            {(
                                [
                                    ['low', 'Nhẹ'],
                                    ['medium', 'Vừa'],
                                    ['high', 'Cao']
                                ] as const
                            ).map(([k, l]) => (
                                <button key={k} className={quality === k ? 'on' : ''} onClick={() => st.setQuality(k)}>
                                    {l}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
            <div style={{ position: 'relative' }}>
                <button className={`icon-btn ${menu === 'export' ? 'on' : ''}`} title="Xuất & lưu" aria-label="Xuất & lưu" onClick={() => setMenu(menu === 'export' ? null : 'export')}>
                    <Icon name="download" />
                </button>
                {menu === 'export' && (
                    <div className="menu-pop glass">
                        <button className="cmd-item" onClick={() => (close(), void exportPNG())}>
                            <Icon name="image" size={17} /> Ảnh PNG (độ nét ×2)
                        </button>
                        <button className="cmd-item" onClick={() => (close(), exportSVG())}>
                            <Icon name="vector-polygon" size={17} /> Ảnh vectơ SVG
                        </button>
                        <button className="cmd-item" onClick={() => (close(), st.go('report'))}>
                            <Icon name="printer" size={17} /> Báo cáo lời giải (in / PDF)
                        </button>
                        <div className="menu-sep" />
                        <button className="cmd-item" onClick={() => (close(), exportJSON())}>
                            <Icon name="file-json" size={17} /> Lưu tệp dự án (.json)
                        </button>
                        <button className="cmd-item" onClick={() => (close(), file.current?.click())}>
                            <Icon name="upload" size={17} /> Mở tệp dự án…
                        </button>
                        <button className="cmd-item" onClick={() => (close(), void saveNow().then(() => st.toast('Đã lưu vào trình duyệt', 'ok')))}>
                            <Icon name="save" size={17} /> Lưu ngay <small>Ctrl S</small>
                        </button>
                    </div>
                )}
                <input
                    ref={file}
                    type="file"
                    accept=".json,application/json"
                    hidden
                    onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) importJSONText(await f.text());
                        e.target.value = '';
                    }}
                />
            </div>
            <button className="icon-btn desktop-only" onClick={() => st.setTheme(theme === 'dark' ? 'light' : 'dark')} title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'} aria-label="Đổi giao diện sáng/tối">
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
            <button className="icon-btn desktop-only" onClick={() => st.set({ helpOpen: true })} title="Trợ giúp & phím tắt (?)" aria-label="Trợ giúp">
                <Icon name="circle-help" />
            </button>
            <button className={`icon-btn ${rightOpen ? 'on' : ''}`} onClick={() => st.set({ rightOpen: !rightOpen })} title="Bảng thuộc tính" aria-label="Bật/tắt bảng thuộc tính">
                <Icon name="sliders-horizontal" />
            </button>
        </header>
    );
}
