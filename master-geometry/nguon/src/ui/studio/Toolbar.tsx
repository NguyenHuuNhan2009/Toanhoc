// Thanh công cụ trái: nhóm công cụ (biểu tượng kèm chữ) → bảng chọn mở ra bên cạnh. Trên điện thoại là thanh dưới cùng.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { addTemplateSolid, DocDraft } from '../../geometry-core/doc';
import { thumbSvg } from '../../renderer-2d/thumb';
import { CATALOG } from '../../solids/catalog';
import { GROUPS, TOOLS, type ToolGroup } from '../../tools/tools';
import { getApp, useApp } from '../../store/store';
import { Icon } from '../icons';

export function insertTemplate(id: string) {
    const e = CATALOG.find((c) => c.id === id);
    if (!e) return;
    const st = getApp();
    const dr = new DocDraft(st.doc);
    const { solid } = addTemplateSolid(dr, e.template, e.params);
    st.commit(dr.done(), `Thêm ${e.title}`);
    st.set({ selection: [solid], rightTab: 'props' });
    st.requestFit();
    st.toast(`Đã thêm ${e.title}`, 'ok');
}

export function Toolbar() {
    const tool = useApp((s) => s.tool);
    const setTool = useApp((s) => s.setTool);
    const [open, setOpen] = useState<ToolGroup | 'shapes' | null>(null);
    /** nút vừa bấm nằm ở đâu, để bảng chọn mở ngang với nó */
    const [at, setAt] = useState(0);
    const dock = useRef<HTMLDivElement>(null);
    const pop = useRef<HTMLDivElement>(null);
    const current = TOOLS.find((t) => t.id === tool);

    useEffect(() => {
        if (!open) return;
        const close = (e: PointerEvent) => {
            if (!dock.current?.contains(e.target as Node)) setOpen(null);
        };
        const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
        window.addEventListener('pointerdown', close);
        window.addEventListener('keydown', esc);
        return () => {
            window.removeEventListener('pointerdown', close);
            window.removeEventListener('keydown', esc);
        };
    }, [open]);

    // bảng chọn mở ngang với nút, nhưng không tụt xuống dưới mép cửa sổ (điện thoại: vị trí do CSS đặt)
    useLayoutEffect(() => {
        const el = pop.current,
            d = dock.current;
        if (!el || !d) return;
        el.style.setProperty('--at', `${Math.max(0, Math.min(at - 6, d.clientHeight - el.offsetHeight))}px`);
    }, [open, at]);

    const toggle = (g: ToolGroup | 'shapes', el: HTMLElement) => {
        if (g === 'select') {
            setTool('select');
            setOpen(null);
            return;
        }
        setAt(el.getBoundingClientRect().top - dock.current!.getBoundingClientRect().top);
        setOpen(open === g ? null : g);
    };

    return (
        <div className="s-dock" ref={dock}>
            <div className="s-tools glass" role="toolbar" aria-label="Công cụ dựng hình">
                {GROUPS.map((g) => {
                    const active = current?.group === g.key;
                    return (
                        <button key={g.key} className={`dock-btn ${active ? 'on' : ''} ${open === g.key ? 'open' : ''}`} title={g.label} aria-label={g.label} aria-expanded={g.key === 'select' ? undefined : open === g.key} onClick={(e) => toggle(g.key, e.currentTarget)}>
                            <Icon name={active && current && g.key !== 'select' ? current.icon : g.icon} size={20} />
                            <span>{g.short}</span>
                        </button>
                    );
                })}
                <i className="sep" />
                <button className={`dock-btn ${open === 'shapes' ? 'open' : ''}`} title="Thêm khối mẫu" aria-label="Thêm khối mẫu" aria-expanded={open === 'shapes'} onClick={(e) => toggle('shapes', e.currentTarget)}>
                    <Icon name="shapes" size={20} />
                    <span>Khối mẫu</span>
                </button>
            </div>
            {open && open !== 'shapes' && (
                <div className="flyout pop scroll-y" role="menu" ref={pop} aria-label={GROUPS.find((g) => g.key === open)?.label}>
                    <h4>{GROUPS.find((g) => g.key === open)?.label}</h4>
                    {TOOLS.filter((t) => t.group === open).map((t) => (
                        <button
                            key={t.id}
                            role="menuitem"
                            className={`tool-item ${tool === t.id ? 'on' : ''}`}
                            onClick={() => {
                                setTool(t.id);
                                setOpen(null);
                                if (t.ask && !t.steps && !t.multi) {
                                    // công cụ chỉ cần nhập số: mở hộp nhập ngay
                                    setTimeout(() => {
                                        const st = getApp();
                                        st.set({ ask: { title: t.label, fields: t.ask!.map((a) => ({ ...a })), onOk: (vals) => runAskTool(t.id, vals) } });
                                    }, 0);
                                }
                            }}
                            title={t.hint}
                        >
                            <Icon name={t.icon} size={18} />
                            <span className="ti-text">
                                <b>{t.label}</b>
                                <small>{t.hint}</small>
                            </span>
                            {t.status === 'beta' && <span className="badge warn">Thử nghiệm</span>}
                            {t.key && <span className="kbd">{t.key}</span>}
                        </button>
                    ))}
                </div>
            )}
            {open === 'shapes' && <Shapes ref={pop} onPick={() => setOpen(null)} />}
        </div>
    );
}

/** bảng khối mẫu: hình được vẽ dần, để bảng mở ra ngay khi bấm */
function Shapes({ ref, onPick }: { ref: React.Ref<HTMLDivElement>; onPick: () => void }) {
    const dark = useApp((s) => s.theme === 'dark');
    const [n, setN] = useState(6);
    useEffect(() => {
        if (n >= CATALOG.length) return;
        const raf = requestAnimationFrame(() => setN(n + 4));
        return () => cancelAnimationFrame(raf);
    }, [n]);
    return (
        <div className="flyout flyout-wide pop scroll-y" role="menu" ref={ref} aria-label="Thêm khối mẫu vào dự án">
            <h4>Thêm khối mẫu vào dự án</h4>
            <div className="mini-grid">
                {CATALOG.map((e, i) => (
                    <button
                        key={e.id}
                        role="menuitem"
                        className="mini-card"
                        onClick={() => {
                            insertTemplate(e.id);
                            onPick();
                        }}
                        title={e.subtitle}
                    >
                        <span className="fig" dangerouslySetInnerHTML={{ __html: i < n ? thumbSvg(e, dark) : '' }} />
                        <b>{e.title}</b>
                    </button>
                ))}
            </div>
        </div>
    );
}

function runAskTool(id: string, vals: Record<string, string>) {
    const t = TOOLS.find((x) => x.id === id);
    if (!t?.run) return;
    const st = getApp();
    const dr = new DocDraft(st.doc);
    let res: string[] | string;
    try {
        res = t.run(dr, [], vals, { computed: st.computed });
    } catch (e) {
        res = e instanceof Error ? e.message : String(e);
    }
    if (typeof res === 'string') {
        st.toast(res, 'error');
        return;
    }
    st.commit(dr.done(), t.label);
    st.set({ selection: res, tool: 'select' });
    const o = getApp().doc.objects[res[0]];
    if (o) st.toast(`Đã tạo ${o.name}`, 'ok');
    st.requestFit();
}
