// Cây đối tượng: đối tượng gốc và các thành phần (đỉnh, cạnh…) theo nhóm; ẩn/hiện, xoá, tìm.

import { useMemo, useState } from 'react';
import { describe } from '../../geometry-core/doc';
import type { Id } from '../../geometry-core/types';
import { deleteObjects, toggleVisible } from '../../store/actions';
import { getApp, useApp } from '../../store/store';
import { Icon } from '../icons';
import { Notation } from '../Notation';
import { KIND_ICON, KIND_LABEL } from './common';

const plain = (s: string) => s.replace(/\$([^$]*)\$/g, '$1').replace(/\\perp/g, '⊥').replace(/\\parallel/g, '∥').replace(/\\[a-z]+/g, '').replace(/[{}]/g, '');

export function ObjectsPanel() {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const selection = useApp((s) => s.selection);
    const [q, setQ] = useState('');
    const [open, setOpen] = useState<Record<Id, boolean>>({});
    const [showAux, setShowAux] = useState(false);
    const st = getApp();

    const { roots, children } = useMemo(() => {
        const children: Record<Id, Id[]> = {};
        const roots: Id[] = [];
        for (const id of doc.order) {
            const o = doc.objects[id];
            if (!o) continue;
            if (o.group && doc.objects[o.group]) (children[o.group] ??= []).push(id);
            else roots.push(id);
        }
        return { roots, children };
    }, [doc]);

    const ql = q.trim().toLowerCase();
    const match = (id: Id) => {
        const o = doc.objects[id];
        return !ql || o.name.toLowerCase().includes(ql) || KIND_LABEL[o.kind].toLowerCase().includes(ql);
    };

    const Row = ({ id, depth }: { id: Id; depth: number }) => {
        const o = doc.objects[id];
        const kids = (children[id] ?? []).filter((k) => showAux || !doc.objects[k].aux);
        const isOpen = open[id] ?? false;
        const bad = computed[id]?.k === 'undef';
        return (
            <>
                <div className={`obj-row ${selection.includes(id) ? 'on' : ''}`} style={{ paddingLeft: 5 + depth * 18, opacity: o.visible ? 1 : 0.55 }} onClick={(e) => st.select([id], e.shiftKey || e.metaKey || e.ctrlKey)}>
                    {kids.length ? (
                        <button
                            className="icon-btn"
                            style={{ width: 22, height: 30 }}
                            aria-label={isOpen ? 'Thu gọn' : 'Mở rộng'}
                            onClick={(e) => {
                                e.stopPropagation();
                                setOpen({ ...open, [id]: !isOpen });
                            }}
                        >
                            <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} size={14} />
                        </button>
                    ) : (
                        <span style={{ width: 22, flex: 'none' }} />
                    )}
                    <Icon name={KIND_ICON[o.kind]} size={16} />
                    <span className="nm">
                        <Notation text={o.name} />
                    </span>
                    <span className="ds" title={plain(describe(doc, o))}>
                        {bad ? <span style={{ color: 'var(--warn)' }}>không xác định</span> : plain(describe(doc, o))}
                    </span>
                    {kids.length > 0 && <span className="badge">{kids.length}</span>}
                    <button
                        className={`icon-btn act ${o.visible ? '' : 'off'}`}
                        aria-label={o.visible ? `Ẩn ${o.name}` : `Hiện ${o.name}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            toggleVisible(id);
                        }}
                    >
                        <Icon name={o.visible ? 'eye' : 'eye-off'} size={16} />
                    </button>
                    <button
                        className="icon-btn act"
                        aria-label={`Xoá ${o.name}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            deleteObjects([id]);
                        }}
                    >
                        <Icon name="trash-2" size={16} />
                    </button>
                </div>
                {isOpen && kids.map((k) => <Row key={k} id={k} depth={depth + 1} />)}
            </>
        );
    };

    const list = roots.filter((id) => (showAux || !doc.objects[id].aux) && (match(id) || (children[id] ?? []).some(match)));
    return (
        <>
            <div className="search-row">
                <input className="input" placeholder="Tìm đối tượng…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} aria-label="Tìm đối tượng" />
                <button className={`icon-btn ${showAux ? 'on' : ''}`} title="Hiện đối tượng phụ" aria-label="Hiện đối tượng phụ" onClick={() => setShowAux(!showAux)}>
                    <Icon name="layers" size={17} />
                </button>
            </div>
            {list.length === 0 && <p className="hint">{ql ? 'Không có đối tượng nào khớp.' : 'Chưa có đối tượng nào.'}</p>}
            {list.map((id) => (
                <Row key={id} id={id} depth={0} />
            ))}
            {ql && (
                <div style={{ marginTop: 8 }}>
                    {doc.order
                        .filter((id) => doc.objects[id].group && match(id) && !list.includes(id))
                        .slice(0, 30)
                        .map((id) => (
                            <Row key={`s${id}`} id={id} depth={0} />
                        ))}
                </div>
            )}
        </>
    );
}
