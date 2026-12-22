// Studio: thanh trên, công cụ trái, khung nhìn giữa, bảng phải (tab), thanh trạng thái, phím tắt.

import { lazy, Suspense, useEffect, useRef } from 'react';
import { STANDARD_VIEWS } from '../../renderer-2d/camera';
import { fmtName } from '../../renderer-2d/scene';
import { deleteObjects, finishMulti, saveNow, toggleVisible } from '../../store/actions';
import { getApp, useApp, type RightTab } from '../../store/store';
import { TOOLS } from '../../tools/tools';
import { Icon } from '../icons';
import { AxisPanel } from './AxisPanel';
import { CoordsPanel } from './CoordsPanel';
import { InspectorPanel } from './InspectorPanel';
import { LocusPanel } from './LocusPanel';
import { ObjectsPanel } from './ObjectsPanel';
import { ProblemPanel } from './ProblemPanel';
import { PropsPanel } from './PropsPanel';
import { Toolbar } from './Toolbar';
import { TopBar } from './TopBar';
import { Viewport } from './Viewport';

// trình chiếu và hộp chia sẻ chỉ tải khi mở
const Presenter = lazy(() => import('../../present/Presenter').then((m) => ({ default: m.Presenter })));
const ShareDialog = lazy(() => import('../ShareDialog').then((m) => ({ default: m.ShareDialog })));

const TABS: { k: RightTab; label: string; icon: string }[] = [
    { k: 'props', label: 'Thuộc tính', icon: 'sliders-horizontal' },
    { k: 'objects', label: 'Đối tượng', icon: 'list-tree' },
    { k: 'inspector', label: 'Inspector', icon: 'list-checks' },
    { k: 'coords', label: 'Tọa độ', icon: 'square-function' },
    { k: 'axis', label: 'Trục Oxyz', icon: 'axis-3d' },
    { k: 'locus', label: 'Quỹ tích', icon: 'route' },
    { k: 'problem', label: 'Đề bài', icon: 'file-text' }
];

function RightPanel() {
    const tab = useApp((s) => s.rightTab);
    const setTab = useApp((s) => s.setRightTab);
    const measures = useApp((s) => s.doc.order.filter((id) => s.doc.objects[id]?.kind === 'measure').length);
    const tabs = useRef<HTMLDivElement>(null);
    // thẻ đang mở luôn nằm trọn trong hàng thẻ (hàng có thể cuộn ngang khi hẹp)
    useEffect(() => {
        tabs.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }, [tab]);
    return (
        <aside className="s-panel" aria-label="Bảng thuộc tính">
            <div className="grabber mobile-only" onClick={() => getApp().set({ rightOpen: false })} />
            <div className="tabs" role="tablist" ref={tabs}>
                {TABS.map((t) => (
                    <button key={t.k} role="tab" aria-selected={tab === t.k} className={tab === t.k ? 'on' : ''} onClick={() => setTab(t.k)} title={t.label} aria-label={t.label}>
                        <Icon name={t.icon} size={16} />
                        <span className="tl">{t.label}</span>
                        {t.k === 'inspector' && measures > 0 && <span className="badge violet">{measures}</span>}
                    </button>
                ))}
                <button className="mobile-only tab-close" onClick={() => getApp().set({ rightOpen: false })} aria-label="Đóng bảng">
                    <Icon name="x" size={16} />
                </button>
            </div>
            <div className="panel-body scroll-y" role="tabpanel">
                {tab === 'props' && <PropsPanel />}
                {tab === 'objects' && <ObjectsPanel />}
                {tab === 'inspector' && <InspectorPanel />}
                {tab === 'coords' && <CoordsPanel />}
                {tab === 'axis' && <AxisPanel />}
                {tab === 'locus' && <LocusPanel />}
                {tab === 'problem' && <ProblemPanel />}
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
    return (
        <footer className="s-status">
            <span>
                Công cụ: <b>{t?.label ?? 'Chọn'}</b>
            </span>
            <span>
                Đối tượng: <b>{doc.order.length}</b>
            </span>
            {sel.length > 0 && (
                <span>
                    Đang chọn: <b>{sel.map(name).join(', ')}</b>
                </span>
            )}
            {hover && doc.objects[hover] && (
                <span>
                    Con trỏ: <b>{name(hover)}</b>
                </span>
            )}
            <span style={{ marginLeft: 'auto' }}>
                {cam.ortho ? 'Song song' : 'Phối cảnh'} · φ {Math.round(cam.yaw)}° · θ {Math.round(cam.pitch)}°
            </span>
            <span>{doc.settings.mode === 'free' ? <b style={{ color: 'var(--warn)' }}>Chế độ tự do</b> : 'Theo dữ kiện'}</span>
            {!webgl && <span style={{ color: 'var(--warn)' }}>Không có WebGL — vẽ bằng SVG</span>}
        </footer>
    );
}

export function Studio() {
    const rightOpen = useApp((s) => s.rightOpen);
    /** đang dùng công cụ: trên điện thoại, lời nhắc chiếm hàng trên cùng của hình */
    const picking = useApp((s) => s.tool !== 'select');
    const presentOpen = useApp((s) => s.presentOpen);
    const shareOpen = useApp((s) => s.shareOpen);
    const exProgress = useApp((s) => (s.doc.exercise ? `${s.doc.exercise.solved.length}/${s.doc.exercise.questions.length}` : ''));

    useEffect(() => {
        if (window.innerWidth <= 860) getApp().set({ rightOpen: false });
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
        <div className={`studio ${rightOpen ? '' : 'panel-closed'} ${picking ? 'picking' : ''}`}>
            <TopBar />
            <Toolbar />
            <Viewport />
            {rightOpen && <RightPanel />}
            <StatusBar />
            {!rightOpen &&
                (exProgress ? (
                    <button className="sheet-open mobile-only glass ex" onClick={() => getApp().setRightTab('problem')}>
                        <Icon name="target" size={16} /> Đề bài & trả lời · {exProgress}
                    </button>
                ) : (
                    <button className="sheet-open mobile-only glass" onClick={() => getApp().set({ rightOpen: true })}>
                        <Icon name="sliders-horizontal" size={16} /> Thuộc tính & lời giải
                    </button>
                ))}
            <Suspense fallback={null}>
                {presentOpen && <Presenter />}
                {shareOpen && <ShareDialog />}
            </Suspense>
        </div>
    );
}
