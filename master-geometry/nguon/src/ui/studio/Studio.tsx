// Studio: hình tràn cả cửa sổ, các bảng kính nổi quanh hình (thanh trên, công cụ trái, bảng phải, dòng trạng thái); phím tắt.

import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { STANDARD_VIEWS } from '../../renderer-2d/camera';
import { fmtName } from '../../renderer-2d/scene';
import { deleteObjects, finishMulti, saveNow, toggleVisible } from '../../store/actions';
import { getApp, useApp, type RightTab } from '../../store/store';
import { TOOLS } from '../../tools/tools';
import { Icon } from '../icons';
import { Notation } from '../Notation';
import { AxisPanel } from './AxisPanel';
import { CoordsPanel } from './CoordsPanel';
import { InspectorPanel } from './InspectorPanel';
import { LocusPanel } from './LocusPanel';
import { ObjectsPanel } from './ObjectsPanel';
import { ProblemPanel } from './ProblemPanel';
import { PropsPanel } from './PropsPanel';
import { Toolbar } from './Toolbar';
import { TopBar, UndoPair } from './TopBar';
import { Viewport } from './Viewport';

// trình chiếu và hộp chia sẻ chỉ tải khi mở
const Presenter = lazy(() => import('../../present/Presenter').then((m) => ({ default: m.Presenter })));
const ShareDialog = lazy(() => import('../ShareDialog').then((m) => ({ default: m.ShareDialog })));

/** short: chữ dưới biểu tượng ở cột bên phải (điện thoại: chữ trên thẻ) · title: tên bảng · aria: đọc cho trình đọc màn hình */
const TABS: { k: RightTab; short: string; title: string; aria?: string; icon: string }[] = [
    { k: 'problem', short: 'Đề bài', title: 'Đề bài', icon: 'file-text' },
    { k: 'inspector', short: 'Lời giải', title: 'Lời giải và kiểm tra', aria: 'Lời giải (Inspector)', icon: 'list-checks' },
    { k: 'props', short: 'Thuộc tính', title: 'Thuộc tính', icon: 'sliders-horizontal' },
    { k: 'objects', short: 'Đối tượng', title: 'Đối tượng', icon: 'list-tree' },
    { k: 'coords', short: 'Tọa độ', title: 'Tọa độ và phương trình', icon: 'square-function' },
    { k: 'axis', short: 'Trục', title: 'Gắn trục Oxyz', icon: 'axis-3d' },
    { k: 'locus', short: 'Quỹ tích', title: 'Quỹ tích', icon: 'route' }
];

const closePanel = () => getApp().set({ rightOpen: false });

/** cột bên phải: các thẻ luôn hiện (máy tính), bảng mở ra bên cạnh; điện thoại: bảng trượt từ dưới lên */
/** kéo tấm trượt xuống thì đóng (điện thoại), chạm nhẹ cũng đóng; kéo chưa tới thì tấm trượt trở lại chỗ cũ */
function useSheetDrag(close: () => void) {
    const from = useRef<number | null>(null);
    const move = (e: React.PointerEvent<HTMLElement>, y: number | null) => {
        const sheet = e.currentTarget.parentElement!;
        sheet.style.transition = y == null ? '' : 'none';
        sheet.style.transform = y == null ? '' : `translateY(${y}px)`;
    };
    const end = (e: React.PointerEvent<HTMLElement>, done: boolean) => {
        if (from.current == null) return;
        const d = e.clientY - from.current;
        from.current = null;
        move(e, null);
        if (done && (d > 56 || Math.abs(d) < 5)) close();
    };
    return {
        onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
            from.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
        },
        onPointerMove: (e: React.PointerEvent<HTMLElement>) => from.current != null && move(e, Math.max(0, e.clientY - from.current)),
        onPointerUp: (e: React.PointerEvent<HTMLElement>) => end(e, true),
        onPointerCancel: (e: React.PointerEvent<HTMLElement>) => end(e, false)
    };
}

function SidePanel() {
    const drag = useSheetDrag(closePanel);
    const tab = useApp((s) => s.rightTab);
    const open = useApp((s) => s.rightOpen);
    const measures = useApp((s) => s.doc.order.filter((id) => s.doc.objects[id]?.kind === 'measure').length);
    const rail = useRef<HTMLDivElement>(null);
    const body = useRef<HTMLDivElement>(null);
    // thẻ đang mở luôn nằm trọn trong hàng thẻ (điện thoại: hàng cuộn ngang)
    useEffect(() => {
        rail.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
        body.current?.scrollTo(0, 0);
    }, [tab, open]);
    const cur = TABS.find((t) => t.k === tab)!;
    return (
        <aside className={`s-side glass ${open ? 'open' : ''}`} aria-label="Bảng thuộc tính và lời giải">
            <button className="grabber mobile-only" {...drag} aria-label="Kéo xuống để đóng bảng" tabIndex={-1} />
            {open && (
                <section className="s-panel">
                    <header className="panel-head desktop-only">
                        <h2>{cur.title}</h2>
                        <button className="icon-btn" onClick={closePanel} aria-label="Đóng bảng" title="Đóng bảng">
                            <Icon name="x" />
                        </button>
                    </header>
                    <div className="panel-body scroll-y" role="tabpanel" aria-label={cur.title} ref={body}>
                        {tab === 'props' && <PropsPanel />}
                        {tab === 'objects' && <ObjectsPanel />}
                        {tab === 'inspector' && <InspectorPanel />}
                        {tab === 'coords' && <CoordsPanel />}
                        {tab === 'axis' && <AxisPanel />}
                        {tab === 'locus' && <LocusPanel />}
                        {tab === 'problem' && <ProblemPanel />}
                    </div>
                </section>
            )}
            <div className="s-rail">
                <div className="tabs" role="tablist" aria-label="Các bảng" ref={rail}>
                    {TABS.map((t) => (
                        <button key={t.k} role="tab" aria-selected={open && tab === t.k} className={`dock-btn ${open && tab === t.k ? 'on' : ''}`} onClick={() => (open && tab === t.k ? closePanel() : getApp().setRightTab(t.k))} title={t.title} aria-label={t.aria ?? t.title}>
                            <Icon name={t.icon} size={20} />
                            <span>{t.short}</span>
                            {t.k === 'inspector' && measures > 0 && <em className="count">{measures}</em>}
                        </button>
                    ))}
                </div>
                <button className="icon-btn rail-toggle desktop-only" onClick={() => getApp().set({ rightOpen: !open })} title={open ? 'Thu gọn bảng' : 'Mở bảng'} aria-label="Bật/tắt bảng thuộc tính" aria-pressed={open}>
                    <Icon name={open ? 'chevron-right' : 'chevron-left'} />
                </button>
                <button className="icon-btn tab-close mobile-only" onClick={closePanel} aria-label="Đóng bảng">
                    <Icon name="x" />
                </button>
            </div>
        </aside>
    );
}

function StatusBar() {
    const doc = useApp((s) => s.doc);
    const sel = useApp((s) => s.selection);
    const hover = useApp((s) => s.hover);
    const cam = useApp((s) => s.cam);
    const tool = useApp((s) => s.tool);
    const webgl = useApp((s) => s.webgl);
    const t = TOOLS.find((x) => x.id === tool);
    const name = (id: string | null) => (id && doc.objects[id] ? fmtName(doc.objects[id].name) : '');
    const over = hover && doc.objects[hover] && !sel.includes(hover) ? hover : null;
    const deg = (x: number) => Math.round(((((x + 180) % 360) + 360) % 360) - 180);
    return (
        <footer className="s-status desktop-only">
            <div className="glass">
                <span>{t?.label ?? 'Chọn'}</span>
                {sel.length > 0 ? (
                    <span className="st-sel">
                        Đang chọn{' '}
                        <b>
                            <Notation text={sel.map(name).join(', ')} />
                        </b>
                    </span>
                ) : (
                    <span>{doc.order.length} đối tượng</span>
                )}
                {over && (
                    <span>
                        Con trỏ ở{' '}
                        <b>
                            <Notation text={name(over)} />
                        </b>
                    </span>
                )}
                <span className="st-cam" title="Góc nhìn: phương vị và góc nâng">
                    {deg(cam.yaw)}° / {Math.round(cam.pitch)}°
                </span>
                {doc.settings.mode === 'free' && <span className="warn">Chế độ tự do</span>}
                {!webgl && <span className="warn">Không có WebGL: vẽ bằng SVG</span>}
            </div>
        </footer>
    );
}

/** điện thoại: hàng nút ngay trên thanh công cụ */
function PhoneActions() {
    const open = useApp((s) => s.rightOpen);
    const exProgress = useApp((s) => (s.doc.exercise ? `${s.doc.exercise.solved.length}/${s.doc.exercise.questions.length}` : ''));
    if (open) return null;
    return (
        <div className="s-actions mobile-only">
            <UndoPair />
            {exProgress ? (
                <button className="sheet-open ex" onClick={() => getApp().setRightTab('problem')}>
                    <Icon name="target" size={17} /> Đề bài & trả lời · {exProgress}
                </button>
            ) : (
                <button className="sheet-open glass" onClick={() => getApp().set({ rightOpen: true })}>
                    <Icon name="chevron-down" className="flip" size={17} /> Thuộc tính & lời giải
                </button>
            )}
            <button className="icon-btn glass fit-btn" title="Căn khung" aria-label="Căn khung" onClick={() => getApp().requestFit()}>
                <Icon name="maximize" />
            </button>
        </div>
    );
}

export function Studio() {
    const rightOpen = useApp((s) => s.rightOpen);
    /** đang dùng công cụ: trên điện thoại, lời nhắc chiếm hàng trên cùng của hình */
    const picking = useApp((s) => s.tool !== 'select');
    const presentOpen = useApp((s) => s.presentOpen);
    const shareOpen = useApp((s) => s.shareOpen);
    const quality = useApp((s) => s.quality);

    // điện thoại: vào phòng dựng thì thấy trọn hình trước, bảng đóng
    useLayoutEffect(() => {
        if (window.innerWidth <= 860) getApp().set({ rightOpen: false });
    }, []);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const st = getApp();
            if (st.screen !== 'studio' || st.confirm || st.ask || st.commandOpen || st.helpOpen || st.presentOpen || st.shareOpen) return;
            const el = e.target as HTMLElement;
            if (el.closest('input, textarea, select, [contenteditable]')) return;
            const mod = e.ctrlKey || e.metaKey;
            const k = e.key.toLowerCase();
            if (mod && k === 'z') {
                e.preventDefault();
                e.shiftKey ? st.redo() : st.undo();
            } else if (mod && k === 'y') {
                e.preventDefault();
                st.redo();
            } else if (mod && k === 's') {
                e.preventDefault();
                void saveNow().then(() => st.toast('Đã lưu', 'ok'));
            } else if (mod) return;
            else if (e.key === 'Escape') {
                if (st.tool !== 'select') st.setTool('select');
                else if (st.relationResult) st.set({ relationResult: null });
                else st.select([]);
            } else if (e.key === 'Delete' || e.key === 'Backspace') {
                if (st.selection.length) {
                    e.preventDefault();
                    deleteObjects(st.selection);
                }
            } else if (e.key === 'Enter') finishMulti();
            else if (k === 'f') st.requestFit();
            else if (k === 'o') st.setCam({ ortho: !st.cam.ortho });
            else if (k === 'g') st.setDisplay({ grid: !st.display.grid });
            else if (k === 'x') st.setDisplay({ axes: !st.display.axes });
            else if (k === 'h') st.selection.forEach(toggleVisible);
            else if (e.key === '?') st.set({ helpOpen: true });
            else if (/^[1-6]$/.test(e.key)) {
                const v = STANDARD_VIEWS[Number(e.key) - 1];
                if (v) {
                    st.setCam({ yaw: v.yaw, pitch: v.pitch });
                    st.requestFit();
                }
            } else {
                const tool = TOOLS.find((t) => t.key && t.key.toLowerCase() === k);
                if (tool) st.setTool(tool.id);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    return (
        <div className={`studio ${rightOpen ? 'panel-open' : 'panel-closed'} ${picking ? 'picking' : ''} ${quality === 'low' ? 'plain' : ''}`}>
            <Viewport />
            <TopBar />
            <Toolbar />
            <SidePanel />
            <StatusBar />
            <PhoneActions />
            <Suspense fallback={null}>
                {presentOpen && <Presenter />}
                {shareOpen && <ShareDialog />}
            </Suspense>
        </div>
    );
}
