// Thanh trên của Studio, ba cụm kính nổi: dự án (về thư viện, tên, lưu) và hoàn tác · kiểu hiển thị · trình chiếu, chia sẻ, góc nhìn, xuất.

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
    { k: 'glass', label: 'Kính', icon: 'gem', hint: 'Khối kính màu, nhìn xuyên được, có bóng dưới sàn' },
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

/** hoàn tác, làm lại: ở thanh trên (máy tính) hoặc ngay trên thanh công cụ (điện thoại) */
export function UndoPair({ className = '' }: { className?: string }) {
    const canUndo = useApp((s) => s.past.length > 0);
    const canRedo = useApp((s) => s.future.length > 0);
    const st = getApp();
    return (
        <div className={`undo-pair glass ${canUndo || canRedo ? '' : 'idle'} ${className}`} role="group" aria-label="Hoàn tác và làm lại">
            <button className="icon-btn" disabled={!canUndo} onClick={() => st.undo()} title="Hoàn tác (Ctrl+Z)" aria-label="Hoàn tác">
                <Icon name="undo-2" />
            </button>
            <button className="icon-btn" disabled={!canRedo} onClick={() => st.redo()} title="Làm lại (Ctrl+Shift+Z)" aria-label="Làm lại">
                <Icon name="redo-2" />
            </button>
        </div>
    );
}

const SAVE_TEXT = { saved: 'Đã lưu', saving: 'Đang lưu…', dirty: 'Chưa lưu', error: 'Lỗi lưu', idle: 'Chưa lưu' } as const;

export function TopBar() {
    const doc = useApp((s) => s.doc);
    const saveState = useApp((s) => s.saveState);
    const mode = useApp((s) => s.display.mode);
    const theme = useApp((s) => s.theme);
    const st = getApp();
    const [name, setName] = useState(doc.name);
    const [menu, setMenu] = useState<'view' | 'export' | null>(null);
    const close = () => setMenu(null);
    const ref = useClickAway(!!menu, close);
    const file = useRef<HTMLInputElement>(null);
    useEffect(() => setName(doc.name), [doc.name]);
    useEffect(() => {
        if (!menu) return;
        const esc = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            setMenu(null);
        };
        window.addEventListener('keydown', esc, true);
        return () => window.removeEventListener('keydown', esc, true);
    }, [menu]);
    const none = !doc.order.length;
    const saved = saveState === 'idle' ? SAVE_TEXT.idle : SAVE_TEXT[saveState];

    return (
        <header className="s-top" ref={ref}>
            <div className="bar glass bar-doc">
                <button className="home-btn" title="Về thư viện hình" aria-label="Về thư viện hình" onClick={() => st.go('home')}>
                    <Icon name="arrow-left" />
                    <BrandMark size={28} />
                </button>
                <input
                    className="name"
                    value={name}
                    aria-label="Tên dự án"
                    title={name}
                    spellCheck={false}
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
                <button className="save-pill desktop-only" title={`${saved}. Bấm để lưu ngay (Ctrl+S)`} aria-label={`${saved}. Lưu ngay`} onClick={() => void saveNow()}>
                    <span className={`dot-status ${saveState}`} />
                    <span className="tl">{saved}</span>
                </button>
            </div>
            <UndoPair className="desktop-only" />
            <div className="bar glass bar-modes desktop-only" role="radiogroup" aria-label="Kiểu hiển thị">
                {MODES.map((m) => (
                    <button key={m.k} className={`mode-btn ${mode === m.k ? 'on' : ''}`} onClick={() => st.setDisplay({ mode: m.k })} title={m.hint} role="radio" aria-checked={mode === m.k} aria-label={m.label}>
                        <Icon name={m.icon} size={16} />
                        <span className="tl">{m.label}</span>
                    </button>
                ))}
            </div>
            <div className="bar glass bar-act">
                <button className="btn sm mint present-btn" onClick={() => st.set({ presentOpen: true })} disabled={none} title="Trình chiếu lời giải: hình tự dựng từng bước kèm lời giải" aria-label="Trình chiếu lời giải">
                    <Icon name="presentation" size={17} /> <span className="tl">Trình chiếu</span>
                </button>
                <button className="icon-btn" onClick={() => st.set({ shareOpen: true })} disabled={none} title="Chia sẻ bằng liên kết / mã QR" aria-label="Chia sẻ bằng liên kết hoặc mã QR">
                    <Icon name="qr-code" />
                </button>
                <div className="menu-wrap">
                    <button className={`icon-btn ${menu === 'view' ? 'on' : ''}`} title="Góc nhìn & hiển thị" aria-label="Góc nhìn & hiển thị" aria-expanded={menu === 'view'} onClick={() => setMenu(menu === 'view' ? null : 'view')}>
                        <Icon name="scan-eye" />
                    </button>
                    {menu === 'view' && <ViewMenu />}
                </div>
                <div className="menu-wrap">
                    <button className={`icon-btn ${menu === 'export' ? 'on' : ''}`} title="Xuất & lưu" aria-label="Xuất & lưu" aria-expanded={menu === 'export'} onClick={() => setMenu(menu === 'export' ? null : 'export')}>
                        <Icon name="download" />
                    </button>
                    {menu === 'export' && (
                        <div className="menu-pop pop">
                            <button className="cmd-item" disabled={none} onClick={() => (close(), void exportPNG())}>
                                <Icon name="image" size={18} /> Ảnh PNG <small>nét gấp đôi</small>
                            </button>
                            <button className="cmd-item" disabled={none} onClick={() => (close(), exportSVG())}>
                                <Icon name="vector-polygon" size={18} /> Ảnh vectơ SVG
                            </button>
                            <button className="cmd-item" disabled={none} onClick={() => (close(), st.go('report'))}>
                                <Icon name="printer" size={18} /> Báo cáo lời giải <small>in, PDF</small>
                            </button>
                            <div className="menu-sep" />
                            <button className="cmd-item" onClick={() => (close(), exportJSON())}>
                                <Icon name="file-json" size={18} /> Lưu tệp dự án <small>.json</small>
                            </button>
                            <button className="cmd-item" onClick={() => (close(), file.current?.click())}>
                                <Icon name="upload" size={18} /> Mở tệp dự án…
                            </button>
                            <button className="cmd-item" onClick={() => (close(), void saveNow().then(() => st.toast('Đã lưu vào trình duyệt', 'ok')))}>
                                <Icon name="save" size={18} /> Lưu ngay <small>Ctrl S</small>
                            </button>
                            <div className="mobile-only">
                                <div className="menu-sep" />
                                <button className="cmd-item" onClick={() => (close(), st.set({ helpOpen: true }))}>
                                    <Icon name="circle-help" size={18} /> Trợ giúp
                                </button>
                            </div>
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
                <i className="sep desktop-only" />
                <button className="btn ghost sm cmd-btn desktop-only" onClick={() => st.set({ commandOpen: true })} title="Hộp lệnh nhanh (Ctrl+K)" aria-label="Hộp lệnh nhanh">
                    <Icon name="command" size={16} /> <span className="tl">Lệnh</span> <span className="kbd">Ctrl K</span>
                </button>
                <button className="icon-btn desktop-only" onClick={() => st.setTheme(theme === 'dark' ? 'light' : 'dark')} title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'} aria-label="Đổi giao diện sáng/tối">
                    <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
                </button>
                <button className="icon-btn desktop-only" onClick={() => st.set({ helpOpen: true })} title="Trợ giúp & phím tắt (?)" aria-label="Trợ giúp">
                    <Icon name="circle-help" />
                </button>
            </div>
        </header>
    );
}

/** chọn một trong vài giá trị */
function Pick<T extends string | boolean>({ label, value, items, onPick }: { label: string; value: T; items: [T, string][]; onPick: (v: T) => void }) {
    return (
        <div className="menu-row" role="radiogroup" aria-label={label}>
            <span>{label}</span>
            <div className="seg">
                {items.map(([k, l]) => (
                    <button key={String(k)} role="radio" aria-checked={value === k} className={value === k ? 'on' : ''} onClick={() => onPick(k)}>
                        {l}
                    </button>
                ))}
            </div>
        </div>
    );
}

function ViewMenu() {
    const display = useApp((s) => s.display);
    const cam = useApp((s) => s.cam);
    const quality = useApp((s) => s.quality);
    const theme = useApp((s) => s.theme);
    const st = getApp();
    const at = (v: (typeof STANDARD_VIEWS)[number]) => Math.abs(v.yaw - cam.yaw) < 0.5 && Math.abs(v.pitch - cam.pitch) < 0.5;
    return (
        <div className="menu-pop view-menu pop">
            <div className="menu-h">Góc nhìn chuẩn</div>
            <div className="view-grid">
                {STANDARD_VIEWS.map((v, i) => (
                    <button
                        key={v.key}
                        className={`view-opt ${at(v) ? 'on' : ''}`}
                        onClick={() => {
                            st.setCam({ yaw: v.yaw, pitch: v.pitch });
                            st.requestFit();
                        }}
                    >
                        <span className="kbd desktop-only">{i + 1}</span> {v.label}
                    </button>
                ))}
            </div>
            <div className="menu-h">Cách vẽ</div>
            <div className="mobile-only">
                <Pick label="Kiểu" value={display.mode} items={MODES.map((m) => [m.k, m.label] as [DisplayMode, string])} onPick={(m) => st.setDisplay({ mode: m })} />
            </div>
            <Pick label="Phép chiếu" value={cam.ortho} items={[[true, 'Song song'], [false, 'Phối cảnh']]} onPick={(o) => st.setCam({ ortho: o })} />
            <Pick
                label="Cạnh khuất"
                value={display.hidden}
                items={
                    [
                        ['dash', 'Nét đứt'],
                        ['hide', 'Ẩn'],
                        ['solid', 'Nét liền']
                    ] as [HiddenStyle, string][]
                }
                onPick={(h) => st.setDisplay({ hidden: h })}
            />
            <Pick
                label="Đồ họa"
                value={quality}
                items={[
                    ['low', 'Nhẹ'],
                    ['medium', 'Vừa'],
                    ['high', 'Cao']
                ]}
                onPick={(q) => st.setQuality(q)}
            />
            <div className="mobile-only">
                <Pick label="Giao diện" value={theme} items={[['light', 'Sáng'], ['dark', 'Tối']]} onPick={(t) => st.setTheme(t)} />
            </div>
            <div className="menu-h">Hiện trên hình</div>
            {(
                [
                    ['axes', 'Trục tọa độ Oxyz', 'X'],
                    ['grid', 'Lưới mặt Oxy (bắt điểm 0,25)', 'G'],
                    ['labels', 'Tên điểm', ''],
                    ['measures', 'Kết quả đo', '']
                ] as const
            ).map(([k, l, kb]) => (
                <label key={k} className="menu-check">
                    <input type="checkbox" checked={!!display[k]} onChange={(e) => st.setDisplay({ [k]: e.target.checked })} />
                    <span>{l}</span>
                    {kb && <span className="kbd desktop-only">{kb}</span>}
                </label>
            ))}
        </div>
    );
}
