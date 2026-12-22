// Module dựng theo trục Oxyz: điểm trên trục A(t;0;0), mặt phẳng x = k, hình phẳng trên mặt tọa độ,
// kéo đùn / tịnh tiến / quay quanh trục (Pappus khi hợp lệ), thiết diện di động song song Oxy, nhìn dọc trục.

import { useState } from 'react';
import { addExtrude, addShape2D, addTemplateSolid, DocDraft } from '../../geometry-core/doc';
import type { AxisKey, Id, PlaneKey, Shape2DKey } from '../../geometry-core/types';
import { fmtName } from '../../renderer-2d/scene';
import { getApp, useApp } from '../../store/store';
import { measureName } from '../../tools/tools';
import { Icon } from '../icons';
import { NumField } from '../ParamControls';
import { Section } from './common';

const AX: { k: AxisKey; label: string }[] = [
    { k: 'x', label: 'Ox' },
    { k: 'y', label: 'Oy' },
    { k: 'z', label: 'Oz' }
];
const PL: { k: PlaneKey; label: string; off: string }[] = [
    { k: 'xy', label: 'Oxy', off: 'z' },
    { k: 'yz', label: 'Oyz', off: 'x' },
    { k: 'xz', label: 'Oxz', off: 'y' }
];
const SHAPES: { k: Shape2DKey; label: string }[] = [
    { k: 'square', label: 'Hình vuông' },
    { k: 'rectangle', label: 'Hình chữ nhật' },
    { k: 'rightTriangle', label: 'Tam giác vuông' },
    { k: 'equilateral', label: 'Tam giác đều' },
    { k: 'regular', label: 'Đa giác đều' },
    { k: 'circle', label: 'Hình tròn' }
];

function commit(dr: DocDraft, label: string, select: Id[]) {
    const st = getApp();
    st.commit(dr.done(), label);
    st.set({ selection: select });
    const bad = select.map((id) => getApp().computed[id]).find((c) => c?.k === 'undef') as { reason: string } | undefined;
    if (bad) st.toast(`Không dựng được: ${bad.reason}`, 'warn');
    else st.toast(label, 'ok');
}

/** đảm bảo có tham số tên `name` (tạo thanh trượt nếu chưa có) */
function ensureParam(dr: DocDraft, name: string, value: number, min: number, max: number, step = 0.1): Id {
    const ex = dr.byName(name);
    if (ex && dr.doc.objects[ex].kind === 'param') return ex;
    return dr.add('param', { type: 'param', value, min, max, step }, { name });
}

const isParamName = (s: string) => /^[a-zA-Z]\w*$/.test(s.trim()) && !['pi', 'e', 'sqrt'].includes(s.trim());

export function AxisPanel() {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const selection = useApp((s) => s.selection);
    const display = useApp((s) => s.display);
    const st = getApp();

    // điểm trên trục
    const [pAxis, setPAxis] = useState<AxisKey>('x');
    const [pVal, setPVal] = useState('t');
    // mặt phẳng song song mặt tọa độ
    const [plAxis, setPlAxis] = useState<AxisKey>('z');
    const [plK, setPlK] = useState('2');
    // hình phẳng
    const [shape, setShape] = useState<Shape2DKey>('square');
    const [plane, setPlane] = useState<PlaneKey>('xy');
    const [sa, setSa] = useState(3);
    const [sb, setSb] = useState(2);
    const [sn, setSn] = useState(6);
    const [sk, setSk] = useState(0);
    // biến đổi
    const [tAxis, setTAxis] = useState<AxisKey>('z');
    const [tLen, setTLen] = useState('4');
    const [tSign, setTSign] = useState<1 | -1>(1);
    const [rAngle, setRAngle] = useState(360);

    const sel = selection.map((id) => doc.objects[id]).filter(Boolean);
    const polygon = sel.find((o) => o.kind === 'polygon' && computed[o.id]?.k === 'polygon');
    const solid = sel.find((o) => o.kind === 'solid' && computed[o.id]?.k === 'solid');
    const polygons = doc.order.map((id) => doc.objects[id]).filter((o) => o?.kind === 'polygon');
    const solids = doc.order.map((id) => doc.objects[id]).filter((o) => o?.kind === 'solid' && !o.aux);
    const [secSolid, setSecSolid] = useState<Id | ''>('');
    const movingParam = doc.order.map((id) => doc.objects[id]).find((o) => o?.kind === 'param' && o.name === 'z0');

    const addAxisPoint = () => {
        const dr = new DocDraft(st.doc);
        const v = pVal.trim() || '0';
        let num: number | string = Number(v.replace(',', '.'));
        if (!Number.isFinite(num)) {
            num = v;
            if (isParamName(v)) ensureParam(dr, v, 2, -6, 6);
        }
        const coords = { x: pAxis === 'x' ? num : 0, y: pAxis === 'y' ? num : 0, z: pAxis === 'z' ? num : 0 };
        const id = dr.add('point', { type: 'coords', ...coords });
        commit(dr, `Tạo điểm trên trục O${pAxis}`, [id]);
    };

    const addPlane = () => {
        const dr = new DocDraft(st.doc);
        const v = plK.trim() || '0';
        let k: number | string = Number(v.replace(',', '.'));
        if (!Number.isFinite(k)) {
            k = v;
            if (isParamName(v)) ensureParam(dr, v, 1, -6, 6);
        }
        const id = dr.add('plane', { type: 'axisPlane', axis: plAxis, k }, { name: `(${plAxis} = ${k})` });
        commit(dr, `Tạo mặt phẳng ${plAxis} = ${k}`, [id]);
    };

    const addShape = () => {
        const dr = new DocDraft(st.doc);
        const params: Record<string, number> = shape === 'circle' ? { r: sa } : shape === 'regular' ? { a: sa, n: sn } : { a: sa, b: sb };
        const { polygon: pg } = addShape2D(dr, shape, plane, sk, params);
        commit(dr, `Tạo ${SHAPES.find((s) => s.k === shape)!.label.toLowerCase()} trên ${PL.find((p) => p.k === plane)!.label}`, [pg]);
        st.requestFit();
    };

    const extrude = (pid: Id) => {
        const dr = new DocDraft(st.doc);
        const v = tLen.trim() || '1';
        let L: number | string = Number(v.replace(',', '.'));
        if (!Number.isFinite(L)) {
            L = v;
            if (isParamName(v)) ensureParam(dr, v, 3, 0.2, 10);
        }
        const id = addExtrude(dr, pid, tAxis, L, tSign);
        commit(dr, `Kéo đùn theo ${tSign > 0 ? '' : '−'}O${tAxis}`, [id]);
        st.requestFit();
    };

    const revolve = (pid: Id) => {
        const dr = new DocDraft(st.doc);
        const id = dr.add('solid', { type: 'revolve', profile: pid, axis: tAxis, angle: rAngle }, { name: `Khối tròn xoay ${dr.doc.objects[pid].name}` });
        commit(dr, `Quay quanh O${tAxis} góc ${rAngle}°`, [id]);
        st.requestFit();
    };

    const translate = (pid: Id) => {
        // tịnh tiến hình phẳng: tạo các điểm ảnh và đa giác mới (phép dựng thật, phụ thuộc hình gốc)
        const dr = new DocDraft(st.doc);
        const o = dr.doc.objects[pid];
        const verts = o.def.type === 'polygon' ? o.def.pts : dr.doc.order.filter((id) => dr.doc.objects[id]?.def.type === 'vertex' && (dr.doc.objects[id].def as { of: Id }).of === pid);
        if (!verts.length) return st.toast('Hình này không có đỉnh để tịnh tiến', 'warn');
        const v = tLen.trim() || '1';
        const num = Number(v.replace(',', '.'));
        const dist = Number.isFinite(num) ? num * tSign : tSign > 0 ? v : `-(${v})`;
        const imgs = verts.map((p) => dr.add('point', { type: 'translate', p, axis: tAxis, dist }, { name: `${dr.doc.objects[p].name}1` }));
        const pg = dr.add('polygon', { type: 'polygon', pts: imgs });
        imgs.forEach((a, i) => dr.segment(a, imgs[(i + 1) % imgs.length]));
        commit(dr, `Tịnh tiến ${o.name} theo O${tAxis}`, [pg]);
    };

    const movingSection = () => {
        const sid = secSolid || solid?.id;
        if (!sid) return st.toast('Chọn một khối để cắt', 'warn');
        const c = computed[sid];
        let zmin = 0,
            zmax = 5;
        if (c?.k === 'solid') {
            const pts = c.poly?.pts ?? c.vpts ?? [];
            if (pts.length) {
                zmin = Math.min(...pts.map((p) => p[2]));
                zmax = Math.max(...pts.map((p) => p[2]));
            } else if (c.round) {
                zmin = c.round.c[2] - (c.round.shape === 'sphere' ? c.round.r0 : 0);
                zmax = c.round.c[2] + (c.round.shape === 'sphere' ? c.round.r0 : c.round.h);
            }
        }
        const dr = new DocDraft(st.doc);
        const pz = ensureParam(dr, 'z0', Math.round(((zmin + zmax) / 2) * 100) / 100, Math.round(zmin * 100) / 100, Math.round(zmax * 100) / 100, 0.05);
        const pl = dr.add('plane', { type: 'axisPlane', axis: 'z', k: 'z0' }, { name: '(z = z0)', style: { opacity: 0.1 } });
        const sec = dr.add('section', { type: 'section', solid: sid, plane: pl });
        dr.add('measure', { type: 'measure', what: 'area', refs: [sec] }, { name: measureName(dr, 'area', [sec]) });
        commit(dr, 'Thiết diện di động song song Oxy', [pz]);
    };

    const view = (k: AxisKey) => {
        if (k === 'x') st.setCam({ yaw: 0, pitch: 0 });
        if (k === 'y') st.setCam({ yaw: 90, pitch: 0 });
        if (k === 'z') st.setCam({ yaw: -90, pitch: 89.9 });
        st.requestFit();
    };

    const target = polygon ?? null;

    return (
        <>
            <div className="group">
                <label className="menu-check">
                    <input type="checkbox" checked={display.axes} onChange={(e) => st.setDisplay({ axes: e.target.checked })} />
                    <span>Hiện trục Oxyz</span>
                </label>
                <div className="menu-row">
                    <span>Nhìn dọc trục</span>
                    <div className="seg" role="group" aria-label="Nhìn dọc trục">
                        {AX.map((a) => (
                            <button key={a.k} onClick={() => view(a.k)} title={`Nhìn dọc trục ${a.label}`}>
                                {a.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <Section title="Điểm trên trục">
                <div className="form-row">
                    <div className="seg">
                        {AX.map((a) => (
                            <button key={a.k} className={pAxis === a.k ? 'on' : ''} onClick={() => setPAxis(a.k)}>
                                {a.label}
                            </button>
                        ))}
                    </div>
                    <input className="input mono" style={{ width: 82, flex: '1 1 60px' }} value={pVal} onChange={(e) => setPVal(e.target.value)} onKeyDown={(e) => e.stopPropagation()} aria-label="Tọa độ trên trục" />
                    <button className="btn sm primary" onClick={addAxisPoint}>
                        Tạo
                    </button>
                </div>
                <p className="hint">
                    Nhập số, hoặc một chữ như <b>t</b> để có điểm {pAxis === 'x' ? '(t; 0; 0)' : pAxis === 'y' ? '(0; t; 0)' : '(0; 0; t)'} chạy theo thanh trượt.
                </p>
            </Section>

            <Section title="Mặt phẳng song song mặt tọa độ">
                <div className="form-row">
                    <div className="seg">
                        {AX.map((a) => (
                            <button key={a.k} className={plAxis === a.k ? 'on' : ''} onClick={() => setPlAxis(a.k)}>
                                {a.k} =
                            </button>
                        ))}
                    </div>
                    <input className="input mono" style={{ width: 82, flex: '1 1 60px' }} value={plK} onChange={(e) => setPlK(e.target.value)} onKeyDown={(e) => e.stopPropagation()} aria-label="Giá trị k" />
                    <button className="btn sm primary" onClick={addPlane}>
                        Tạo
                    </button>
                </div>
                <p className="hint">
                    Song song với mặt {plAxis === 'x' ? '(Oyz)' : plAxis === 'y' ? '(Oxz)' : '(Oxy)'}. Nhập một chữ, ví dụ <b>k</b>, để có mặt phẳng di động.
                </p>
            </Section>

            <Section title="Hình phẳng trên mặt tọa độ">
                <div className="form-grid">
                    <label>
                        Hình
                        <select className="input" value={shape} onChange={(e) => setShape(e.target.value as Shape2DKey)}>
                            {SHAPES.map((s) => (
                                <option key={s.k} value={s.k}>
                                    {s.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label>
                        Mặt
                        <select className="input" value={plane} onChange={(e) => setPlane(e.target.value as PlaneKey)}>
                            {PL.map((p) => (
                                <option key={p.k} value={p.k}>
                                    {p.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label>
                        {shape === 'circle' ? 'Bán kính r' : 'Cạnh a'}
                        <NumField value={sa} onChange={setSa} min={0.1} max={50} />
                    </label>
                    {(shape === 'rectangle' || shape === 'rightTriangle') && (
                        <label>
                            Cạnh b
                            <NumField value={sb} onChange={setSb} min={0.1} max={50} />
                        </label>
                    )}
                    {shape === 'regular' && (
                        <label>
                            Số cạnh n
                            <NumField value={sn} onChange={(v) => setSn(Math.round(v))} min={3} max={24} />
                        </label>
                    )}
                    <label>
                        Độ lệch {PL.find((p) => p.k === plane)!.off}
                        <NumField value={sk} onChange={setSk} min={-50} max={50} />
                    </label>
                </div>
                <div className="btn-row">
                    <button className="btn sm primary" onClick={addShape}>
                        <Icon name="plus" size={15} /> Tạo hình phẳng
                    </button>
                </div>
            </Section>

            <Section title="Kéo dài, tịnh tiến, quay quanh trục">
                <div className="form-row">
                    <select
                        className="input"
                        style={{ flex: '1 1 100%' }}
                        value={target?.id ?? ''}
                        onChange={(e) => e.target.value && st.select([e.target.value])}
                        aria-label="Hình phẳng"
                    >
                        <option value="">Chọn hình phẳng…</option>
                        {polygons.map((p) => (
                            <option key={p.id} value={p.id}>
                                {fmtName(p.name)}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="form-row" style={{ marginTop: 8 }}>
                    <div className="seg">
                        {AX.map((a) => (
                            <button key={a.k} className={tAxis === a.k ? 'on' : ''} onClick={() => setTAxis(a.k)}>
                                {a.label}
                            </button>
                        ))}
                    </div>
                    <div className="seg">
                        <button className={tSign > 0 ? 'on' : ''} onClick={() => setTSign(1)} title="Chiều dương">
                            +
                        </button>
                        <button className={tSign < 0 ? 'on' : ''} onClick={() => setTSign(-1)} title="Chiều âm">
                            −
                        </button>
                    </div>
                    <input className="input mono" style={{ width: 64, flex: '1 1 50px' }} value={tLen} onChange={(e) => setTLen(e.target.value)} onKeyDown={(e) => e.stopPropagation()} aria-label="Độ dài" title="Độ dài (số hoặc tên tham số)" />
                </div>
                <div className="btn-row">
                    <button className="btn sm" disabled={!target} onClick={() => target && extrude(target.id)}>
                        <Icon name="arrow-down-to-line" size={15} /> Kéo thành khối
                    </button>
                    <button className="btn sm" disabled={!target} onClick={() => target && translate(target.id)}>
                        <Icon name="move" size={15} /> Tịnh tiến
                    </button>
                </div>
                <div className="form-row" style={{ marginTop: 10 }}>
                    <span className="muted">Góc quay</span>
                    <span style={{ width: 66 }}>
                        <NumField value={rAngle} onChange={(v) => setRAngle(Math.max(1, Math.min(360, v)))} min={1} max={360} />
                    </span>
                    <span className="muted">°</span>
                    <button className="btn sm" disabled={!target} onClick={() => target && revolve(target.id)}>
                        <Icon name="orbit" size={15} /> Quay quanh O{tAxis}
                    </button>
                </div>
                <p className="hint">Thể tích khối tròn xoay dùng định lý Pappus khi hình phẳng nằm cùng mặt phẳng với trục và không cắt trục. Trường hợp khác, ứng dụng báo là không áp dụng được.</p>
            </Section>

            <Section title="Thiết diện di động song song (Oxy)">
                <div className="form-row">
                    <select className="input" style={{ flex: '1 1 140px' }} value={secSolid || solid?.id || ''} onChange={(e) => setSecSolid(e.target.value)} aria-label="Khối bị cắt">
                        <option value="">Chọn khối…</option>
                        {solids.map((s) => (
                            <option key={s.id} value={s.id}>
                                {fmtName(s.name)}
                            </option>
                        ))}
                    </select>
                    <button className="btn sm primary" onClick={movingSection}>
                        Tạo
                    </button>
                </div>
                {movingParam && movingParam.def.type === 'param' && (
                    <div className="btn-row">
                        <button className="btn sm" onClick={() => st.select([movingParam.id])}>
                            <Icon name="sliders-horizontal" size={15} /> Điều khiển z0 = {String(Math.round(movingParam.def.value * 100) / 100).replace('.', ',')}
                        </button>
                    </div>
                )}
                <p className="hint">Tạo mặt phẳng z = z0 có thanh trượt, kèm diện tích thiết diện. Kéo z0 để xem thiết diện thay đổi.</p>
            </Section>

            <Section title="Miền hình hộp a ≤ x ≤ b, …">
                <button
                    className="btn sm"
                    onClick={() => {
                        const dr = new DocDraft(st.doc);
                        const { solid: s } = addTemplateSolid(dr, 'range-box', {});
                        commit(dr, 'Tạo miền hình hộp', [s]);
                        st.setRightTab('props');
                        st.requestFit();
                    }}
                >
                    <Icon name="box" size={15} /> Thêm miền và chỉnh giới hạn
                </button>
            </Section>
        </>
    );
}
