// Thanh công cụ trái: nhóm công cụ → bảng chọn bật ra (kiểu GeoGebra). Trên điện thoại là thanh dưới cùng.

import { useEffect, useRef, useState } from 'react';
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
    const dark = useApp((s) => s.theme === 'dark');
    const [open, setOpen] = useState<ToolGroup | 'shapes' | null>(null);
    const [top, setTop] = useState(0);
    const ref = useRef<HTMLDivElement>(null);
    const current = TOOLS.find((t) => t.id === tool);

    useEffect(() => {
        if (!open) return;
        const close = (e: PointerEvent) => {
            if (!ref.current?.contains(e.target as Node)) setOpen(null);
        };
        const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
        window.addEventListener('pointerdown', close);
        window.addEventListener('keydown', esc);
        return () => {
            window.removeEventListener('pointerdown', close);
            window.removeEventListener('keydown', esc);
        };
    }, [open]);

    const toggle = (g: ToolGroup | 'shapes', el: HTMLElement) => {
        if (g === 'select') {
            setTool('select');
            setOpen(null);
            return;
        }
        setTop(Math.max(8, el.offsetTop - 8));
        setOpen(open === g ? null : g);
    };

    return (
        <div className="s-tools" ref={ref} role="toolbar" aria-label="Công cụ dựng hình">
            {GROUPS.map((g) => {
                const active = current?.group === g.key;
                const icon = active && current && g.key !== 'select' ? current.icon : g.icon;
                return (
                    <button key={g.key} className={`icon-btn ${active ? 'on' : ''}`} title={g.label} aria-label={g.label} aria-expanded={open === g.key} onClick={(e) => toggle(g.key, e.currentTarget)}>
                        <Icon name={icon} size={20} />
                    </button>
                );
            })}
            <div className="tools-sep" />
            <button className={`icon-btn ${open === 'shapes' ? 'on' : ''}`} title="Thêm khối mẫu" aria-label="Thêm khối mẫu" onClick={(e) => toggle('shapes', e.currentTarget)}>
                <Icon name="library" size={20} />
            </button>
            {open && open !== 'shapes' && (
                <div className="flyout glass scroll-y" style={{ top }} role="menu">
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
                            <Icon name={t.icon} size={17} />
                            <span style={{ display: 'grid', minWidth: 0 }}>
                                <span>{t.label}</span>
                                <small className="muted" style={{ fontSize: 11.5, fontWeight: 450, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {t.hint}
                                </small>
                            </span>
                            {t.status === 'beta' && <span className="badge warn k">Thử nghiệm</span>}
                            {t.key && <span className="kbd k">{t.key}</span>}
                        </button>
                    ))}
                </div>
            )}
            {open === 'shapes' && (
                <div className="flyout glass scroll-y flyout-wide" style={{ top: Math.max(8, top - 200) }} role="menu">
                    <h4>Thêm khối mẫu vào dự án</h4>
                    <div className="mini-grid">
                        {CATALOG.map((e) => (
                            <button
                                key={e.id}
                                className="mini-card"
                                onClick={() => {
                                    insertTemplate(e.id);
                                    setOpen(null);
                                }}
                                title={e.subtitle}
                            >
                                <span dangerouslySetInnerHTML={{ __html: thumbSvg(e, dark) }} />
                                <b>{e.title}</b>
                            </button>
                        ))}
                    </div>
                </div>
            )}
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
