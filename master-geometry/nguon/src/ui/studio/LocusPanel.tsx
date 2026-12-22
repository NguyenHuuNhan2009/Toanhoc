// Locus Studio: quỹ tích theo điều kiện (phương trình chính xác + định lý) và vệt điểm (lấy mẫu) có hoạt ảnh.

import { useEffect, useRef, useState } from 'react';
import { DocDraft } from '../../geometry-core/doc';
import type { Id, LocusCond } from '../../geometry-core/types';
import { LOCUS_LABELS } from '../../locus/analytic';
import { fmtName } from '../../renderer-2d/scene';
import { patchObject } from '../../store/actions';
import { getApp, useApp } from '../../store/store';
import { Icon } from '../icons';
import { Tex } from '../Katex';
import { NumField } from '../ParamControls';
import { Section } from './common';

type K = LocusCond['kind'];
const NEEDS: Record<K, { a: 'point' | 'plane' | 'line'; b?: 'point' | 'plane'; v?: string }> = {
    fixedDistance: { a: 'point', v: 'r' },
    equidistantPoints: { a: 'point', b: 'point' },
    equidistantPlanes: { a: 'plane', b: 'plane' },
    distanceToLine: { a: 'line', v: 'r' },
    sumDistances: { a: 'point', b: 'point', v: '2a (tổng)' },
    diffDistances: { a: 'point', b: 'point', v: '2a (hiệu)' },
    ratioDistances: { a: 'point', b: 'point', v: 'k' },
    rightAngle: { a: 'point', b: 'point' }
};
const IN_PLANE: K[] = ['fixedDistance', 'equidistantPoints', 'sumDistances', 'diffDistances', 'rightAngle'];

const isTexy = (s: string) => !/[à-ỹÀ-Ỹđ]|Qua |chỉ phương/i.test(s);

export function LocusPanel() {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const selection = useApp((s) => s.selection);
    const st = getApp();
    const [kind, setKind] = useState<K>('fixedDistance');
    const [a, setA] = useState<Id>('');
    const [b, setB] = useState<Id>('');
    const [v, setV] = useState(2);
    const [plane, setPlane] = useState<Id>('');
    const [tracePt, setTracePt] = useState<Id>('');
    const [driver, setDriver] = useState<Id>('');
    const anim = useRef<number | null>(null);
    const [playing, setPlaying] = useState<Id | null>(null);
    useEffect(() => () => void (anim.current && cancelAnimationFrame(anim.current)), []);

    const objs = doc.order.map((id) => doc.objects[id]).filter((o) => o && computed[o.id] && computed[o.id].k !== 'undef');
    const of = (t: 'point' | 'plane' | 'line') => objs.filter((o) => (t === 'point' ? o.kind === 'point' : t === 'plane' ? o.kind === 'plane' || o.kind === 'polygon' : ['segment', 'line', 'ray'].includes(o.kind)));
    const drivers = objs.filter((o) => o.kind === 'point' && o.def.type === 'onPath');
    const loci = objs.filter((o) => o.kind === 'locus');
    const need = NEEDS[kind];

    const pick = (t: 'point' | 'plane' | 'line', val: Id, set: (x: Id) => void, label: string, full = false) => (
        <label className={full ? 'full' : undefined}>
            {label}
            <select className="input" value={val} onChange={(e) => set(e.target.value)}>
                <option value="">—</option>
                {of(t).map((o) => (
                    <option key={o.id} value={o.id}>
                        {fmtName(o.name)}
                    </option>
                ))}
            </select>
        </label>
    );

    const create = () => {
        if (!a || (need.b && !b)) return st.toast('Chọn đủ đối tượng cho điều kiện', 'warn');
        let cond: LocusCond;
        const ip = plane && IN_PLANE.includes(kind) ? plane : undefined;
        switch (kind) {
            case 'fixedDistance':
                cond = { kind, a, r: v, inPlane: ip };
                break;
            case 'equidistantPoints':
                cond = { kind, a, b, inPlane: ip };
                break;
            case 'equidistantPlanes':
                cond = { kind, a, b };
                break;
            case 'distanceToLine':
                cond = { kind, line: a, r: v };
                break;
            case 'sumDistances':
            case 'diffDistances':
                cond = { kind, a, b, s: v, inPlane: ip };
                break;
            case 'ratioDistances':
                cond = { kind, a, b, k: v };
                break;
            case 'rightAngle':
                cond = { kind, a, b, inPlane: ip };
                break;
        }
        const dr = new DocDraft(st.doc);
        const id = dr.add('locus', { type: 'locusCond', cond });
        st.commit(dr.done(), 'Tạo quỹ tích');
        st.set({ selection: [id] });
        st.requestFit();
    };

    const createTrace = () => {
        if (!tracePt || !driver) return st.toast('Chọn điểm cần vẽ vệt và điểm di động', 'warn');
        if (tracePt === driver) return st.toast('Điểm vẽ vệt phải phụ thuộc vào điểm di động (khác điểm di động)', 'warn');
        const dr = new DocDraft(st.doc);
        const id = dr.add('locus', { type: 'locusTrace', point: tracePt, driver, samples: 160 }, { name: `Vệt ${doc.objects[tracePt].name}` });
        st.commit(dr.done(), 'Tạo vệt điểm');
        st.set({ selection: [id] });
    };

    const play = (drvId: Id) => {
        if (anim.current) cancelAnimationFrame(anim.current);
        if (playing === drvId) {
            setPlaying(null);
            return;
        }
        const o = getApp().doc.objects[drvId];
        if (!o || o.def.type !== 'onPath') return;
        setPlaying(drvId);
        const t0 = performance.now();
        const start = o.def.t;
        const session = Math.random().toString(36).slice(2);
        const step = (t: number) => {
            const cur = getApp().doc.objects[drvId];
            if (!cur || cur.def.type !== 'onPath') return setPlaying(null);
            const tt = (start + (t - t0) / 6000) % 1;
            patchObject(drvId, { def: { ...cur.def, t: tt } }, 'Chạy điểm', `anim:${drvId}:${session}`);
            anim.current = requestAnimationFrame(step);
        };
        anim.current = requestAnimationFrame(step);
    };

    return (
        <>
            {loci.length > 0 && (
                <Section title="Quỹ tích đã tạo">
                    {loci.map((o) => {
                        const c = computed[o.id];
                        if (c?.k !== 'locus') return null;
                        return (
                            <article key={o.id} className={`measure-card ${selection.includes(o.id) ? 'on' : ''}`}>
                                <div className="mc-head">
                                    <button className="mc-title" onClick={() => st.select([o.id])} title="Tô sáng trên hình">
                                        {c.name}
                                    </button>
                                    <span className={`badge ${c.sampled ? 'warn' : 'ok'}`}>{c.sampled ? 'Lấy mẫu số' : 'Chính xác'}</span>
                                </div>
                                {c.equation && c.equation !== '—' && <div className="big">{isTexy(c.equation) ? <Tex>{c.equation}</Tex> : c.equation}</div>}
                                {c.theorem && <p className="hint">{c.theorem}</p>}
                            </article>
                        );
                    })}
                </Section>
            )}
            <Section title="Quỹ tích theo điều kiện">
                <div className="form-grid">
                    <label className="full">
                        Điều kiện của điểm M
                        <select className="input" value={kind} onChange={(e) => setKind(e.target.value as K)}>
                            {(Object.keys(LOCUS_LABELS) as K[]).map((k) => (
                                <option key={k} value={k}>
                                    {LOCUS_LABELS[k]}
                                </option>
                            ))}
                        </select>
                    </label>
                    {pick(need.a, a, setA, need.a === 'point' ? 'Điểm A' : need.a === 'plane' ? 'Mặt phẳng thứ nhất' : 'Đường thẳng')}
                    {need.b && pick(need.b, b, setB, need.b === 'point' ? 'Điểm B' : 'Mặt phẳng thứ hai')}
                    {need.v && (
                        <label>
                            {need.v}
                            <NumField value={v} onChange={setV} min={0.01} max={100} />
                        </label>
                    )}
                    {IN_PLANE.includes(kind) && pick('plane', plane, setPlane, 'Giới hạn trong mặt phẳng (tuỳ chọn)', true)}
                </div>
                <div className="btn-row">
                    <button className="btn sm primary" onClick={create}>
                        <Icon name="route" size={15} /> Tạo quỹ tích
                    </button>
                </div>
                <p className="hint">Kết quả gồm tên hình, phương trình và định lý dùng để kết luận, đã thử lại bằng các điểm mẫu.</p>
            </Section>
            <Section title="Vệt điểm khi một điểm di chuyển">
                {drivers.length === 0 ? (
                    <p className="hint" style={{ marginTop: 0 }}>
                        Cần một <b>điểm chạy trên đường</b>: dùng công cụ Điểm, nhấn lên một cạnh hoặc đường tròn. Sau đó dựng điểm phụ thuộc nó (trung điểm, hình chiếu…) rồi quay lại đây.
                    </p>
                ) : (
                    <>
                        <div className="form-grid">
                            <label>
                                Điểm di động
                                <select className="input" value={driver} onChange={(e) => setDriver(e.target.value)}>
                                    <option value="">—</option>
                                    {drivers.map((o) => (
                                        <option key={o.id} value={o.id}>
                                            {fmtName(o.name)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            {pick('point', tracePt, setTracePt, 'Điểm vẽ vệt')}
                        </div>
                        <div className="btn-row">
                            <button className="btn sm primary" onClick={createTrace}>
                                <Icon name="spline" size={15} /> Tạo vệt
                            </button>
                            {drivers.map((d) => (
                                <button key={d.id} className="btn sm" onClick={() => play(d.id)}>
                                    <Icon name={playing === d.id ? 'pause' : 'play'} size={15} /> {playing === d.id ? 'Dừng' : `Chạy ${fmtName(d.name)}`}
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </Section>
        </>
    );
}
