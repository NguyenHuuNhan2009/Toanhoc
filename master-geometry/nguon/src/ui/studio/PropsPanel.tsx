// Bảng Thuộc tính: tham số khối mẫu (sửa sau khi tạo), tọa độ điểm, kiểu trình bày, khai triển, đo nhanh.

import { useEffect, useRef, useState } from 'react';
import { describe } from '../../geometry-core/doc';
import { fmtNum, recognize } from '../../geometry-core/exact';
import type { GeoObject, Id, NumExpr } from '../../geometry-core/types';
import { roundNet } from '../../solids/net';
import { CATALOG } from '../../solids/catalog';
import { defaults, TEMPLATES } from '../../solids/templates';
import { deleteObjects, makeFree, patchObject, setTemplateParams } from '../../store/actions';
import { getApp, useApp } from '../../store/store';
import { BuilderDialog } from '../BuilderDialog';
import { Icon } from '../icons';
import { Notation } from '../Notation';
import { RichText, Tex } from '../Katex';
import { NumField, ParamControls, Slider } from '../ParamControls';
import { KIND_ICON, KIND_LABEL, quickMeasure, Section, SWATCHES } from './common';
import { fmtName } from '../../renderer-2d/scene';
import { answerLatex } from '../format';
import { classifyPolygon } from '../../sections/classify';
import { answerHidden } from '../../problems/exercise';

const exactTex = (x: number) => recognize(x, { mixed: false })?.latex ?? fmtNum(x, 4).replace(',', '{,}');

export function PropsPanel() {
    const selection = useApp((s) => s.selection);
    const doc = useApp((s) => s.doc);
    if (selection.length === 0) return <ProjectProps />;
    if (selection.length > 1) return <MultiProps ids={selection} />;
    const o = doc.objects[selection[0]];
    if (!o) return <ProjectProps />;
    return <ObjectProps key={o.id} o={o} />;
}

function ProjectProps() {
    const doc = useApp((s) => s.doc);
    const st = getApp();
    const solids = doc.order.map((id) => doc.objects[id]).filter((o) => o && o.kind === 'solid' && !o.aux);
    // hình chỉ có một khối mẫu (mở từ thư viện, dựng từ đề): hiện luôn các thanh kéo; bài Thử sức thì giữ nguyên số đo của đề
    const only = solids.length === 1 && solids[0].def.type === 'template' && !doc.exercise ? solids[0] : null;
    const setSettings = (p: Partial<typeof doc.settings>, label: string) => st.commit({ ...doc, settings: { ...doc.settings, ...p } }, label);
    return (
        <>
            <div className="prop-head">
                <span className="swatch">
                    <Icon name={only ? KIND_ICON.solid : 'layers-3'} size={21} />
                </span>
                <div>
                    <h3>
                        <Notation text={doc.name} />
                    </h3>
                    <p>
                        {doc.order.length} đối tượng · {doc.settings.mode === 'free' ? <b style={{ color: 'var(--warn)' }}>dựng tự do</b> : 'giữ đúng dữ kiện khi kéo'}
                    </p>
                </div>
            </div>
            {only && <TemplateControls key={only.id} o={only} />}
            <p className="tip">
                <Icon name="mouse-pointer-2" size={17} />
                <span>Nhấn vào một điểm, cạnh hay mặt trên hình để xem và sửa riêng. Giữ Shift để chọn nhiều.</span>
            </p>
            {solids.length > 0 && !only && (
                <Section title="Khối trong dự án">
                    {solids.map((s) => (
                        <div key={s.id} className="obj-row" onClick={() => st.select([s.id])}>
                            <Icon name="box" size={16} />
                            <span className="nm">
                                <Notation text={s.name} />
                            </span>
                            <span className="ds">{s.caption ? <RichText text={s.caption} /> : null}</span>
                        </div>
                    ))}
                </Section>
            )}
            <Section title="Cài đặt tính toán">
                <div className="param pair">
                    <label>Đơn vị độ dài</label>
                    <select className="input" value={doc.settings.unitSymbol} onChange={(e) => setSettings({ unitSymbol: e.target.value }, 'Đổi đơn vị')}>
                        <option value="">Không đơn vị</option>
                        <option value="a">Theo a (1 = a)</option>
                        {['cm', 'dm', 'm'].map((u) => (
                            <option key={u} value={u}>
                                {u}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="param pair">
                    <label>Dung sai so sánh</label>
                    <select className="input" value={doc.settings.tolerance} onChange={(e) => setSettings({ tolerance: Number(e.target.value) }, 'Đổi dung sai')}>
                        <option value={1e-6}>10⁻⁶ (lỏng)</option>
                        <option value={1e-9}>10⁻⁹ (chuẩn)</option>
                        <option value={1e-11}>10⁻¹¹ (chặt)</option>
                    </select>
                </div>
                <p className="hint">
                    Hai số lệch nhau ít hơn dung sai thì coi là bằng nhau. Lệch dưới 10⁻³ nhưng vượt dung sai thì báo <b>gần đúng</b>.
                </p>
            </Section>
        </>
    );
}

function MultiProps({ ids }: { ids: Id[] }) {
    const doc = useApp((s) => s.doc);
    const st = getApp();
    const objs = ids.map((id) => doc.objects[id]).filter(Boolean);
    const pts = objs.filter((o) => o.kind === 'point');
    return (
        <>
            <div className="prop-head">
                <span className="swatch">
                    <Icon name="layers" />
                </span>
                <div>
                    <h3>{objs.length} đối tượng</h3>
                    <p>{objs.map((o) => fmtName(o.name)).join(', ')}</p>
                </div>
            </div>
            <div className="btn-row">
                {objs.length === 2 && (
                    <>
                        <button className="btn sm" onClick={() => st.set({ relationResult: { a: objs[0].id, b: objs[1].id } })}>
                            <Icon name="list-checks" size={15} /> Kiểm tra quan hệ
                        </button>
                        <button className="btn sm" onClick={() => quickMeasure('distance', [objs[0].id, objs[1].id])}>
                            <Icon name="ruler" size={15} /> Khoảng cách
                        </button>
                        <button className="btn sm" onClick={() => quickMeasure('angle', [objs[0].id, objs[1].id])}>
                            <Icon name="triangle-right" size={15} /> Góc
                        </button>
                    </>
                )}
                {pts.length === 3 && objs.length === 3 && (
                    <button className="btn sm" onClick={() => quickMeasure('angle3', pts.map((p) => p.id))}>
                        <Icon name="triangle-right" size={15} /> Góc {pts.map((p) => fmtName(p.name)).join('')}
                    </button>
                )}
                <button className="btn sm" onClick={() => deleteObjects(ids)}>
                    <Icon name="trash-2" size={15} /> Xoá
                </button>
            </div>
        </>
    );
}

/** các số đo của khối mẫu: kéo thanh trượt là hình đổi theo, mọi điều kiện vẫn giữ */
function TemplateControls({ o }: { o: GeoObject }) {
    const [builder, setBuilder] = useState(false);
    if (o.def.type !== 'template') return null;
    const { key, params, labels } = o.def;
    const T = TEMPLATES[key];
    if (!T) return null;
    return (
        <>
            <ParamControls specs={T.params} values={{ ...defaults(T), ...params }} labels={labels} onChange={(k, v, final) => setTemplateParams(o.id, { [k]: v }, final ? undefined : `param:${o.id}:${k}`)} />
            <div className="btn-row">
                <button
                    className="btn sm"
                    onClick={() => {
                        const cat = CATALOG.find((e) => e.template === key);
                        setTemplateParams(o.id, { ...defaults(T), ...(cat?.params ?? {}) });
                        getApp().toast('Đã đặt lại số đo mặc định', 'info');
                    }}
                >
                    <Icon name="rotate-ccw" size={15} /> Đặt lại
                </button>
                <button className="btn sm" onClick={() => setBuilder(true)}>
                    <Icon name="wand-sparkles" size={15} /> Smart Builder
                </button>
                <button className="btn sm" onClick={() => makeFree(o.id)} title="Đỉnh thành điểm tự do; ràng buộc không còn được bảo toàn">
                    <Icon name="lock-open" size={15} /> Tự do
                </button>
            </div>
            {builder && <BuilderDialog editSolid={o.id} onClose={() => setBuilder(false)} />}
        </>
    );
}

function ObjectProps({ o }: { o: GeoObject }) {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const c = computed[o.id];
    const st = getApp();
    const [name, setName] = useState(o.name);
    useEffect(() => setName(o.name), [o.name]);
    const unitSym = doc.settings.unitSymbol;
    const undef = c?.k === 'undef' ? c.reason : null;

    return (
        <>
            <div className="prop-head">
                <span className="swatch" style={o.style.color ? { background: `color-mix(in srgb, ${o.style.color} 16%, transparent)`, color: o.style.color } : undefined}>
                    <Icon name={KIND_ICON[o.kind]} size={21} />
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                    <input
                        className="name-edit"
                        value={name}
                        aria-label="Tên đối tượng"
                        onChange={(e) => setName(e.target.value)}
                        onBlur={() => name.trim() && name !== o.name && patchObject(o.id, { name: name.trim() }, 'Đổi tên')}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                            e.stopPropagation();
                        }}
                    />
                    <p>
                        {KIND_LABEL[o.kind]}
                        {o.aux ? ' · phụ' : ''}
                        {o.locked ? ' · đã khoá' : ''}
                    </p>
                </div>
                <button className="icon-btn" title={o.visible ? 'Ẩn (H)' : 'Hiện (H)'} aria-label={o.visible ? 'Ẩn' : 'Hiện'} onClick={() => patchObject(o.id, { visible: !o.visible }, o.visible ? 'Ẩn' : 'Hiện')}>
                    <Icon name={o.visible ? 'eye' : 'eye-off'} />
                </button>
                <button className="icon-btn" title="Xoá (Delete)" aria-label="Xoá" onClick={() => deleteObjects([o.id])}>
                    <Icon name="trash-2" />
                </button>
            </div>
            <p className="desc">
                <RichText text={describe(doc, o)} />
            </p>
            {undef && (
                <div className="fact">
                    <Icon className="ic warn" name="triangle-alert" size={17} />
                    <span>Không xác định: {undef}</span>
                </div>
            )}

            {o.def.type === 'template' && <TemplateControls o={o} />}
            {o.kind === 'solid' && <SolidExtras o={o} />}
            {o.kind === 'section' && <SectionExtras o={o} />}
            {o.kind === 'point' && <PointProps o={o} />}
            {o.kind === 'param' && o.def.type === 'param' && <ParamProps o={o} />}
            {o.kind === 'measure' && c?.k === 'measure' && answerHidden(doc, o.id) && (
                <Section title="Kết quả">
                    <p className="hint" style={{ marginTop: 0 }}>
                        <Icon name="lock" size={14} /> Đáp số đang ẩn để bạn tự giải.
                    </p>
                    <div className="btn-row">
                        <button className="btn sm primary" onClick={() => st.setRightTab('problem')}>
                            <Icon name="pencil" size={15} /> Trả lời
                        </button>
                    </div>
                </Section>
            )}
            {o.kind === 'measure' && c?.k === 'measure' && !answerHidden(doc, o.id) && (
                <Section title="Kết quả">
                    <div className="big">{c.result.ok ? <Tex>{answerLatex(c.result, unitSym)}</Tex> : <span style={{ color: 'var(--warn)' }}>{c.result.reason}</span>}</div>
                    <div className="btn-row">
                        <button className="btn sm" onClick={() => st.setRightTab('inspector')}>
                            <Icon name="list-checks" size={15} /> Xem các bước tính
                        </button>
                    </div>
                </Section>
            )}
            <StyleProps o={o} />
        </>
    );
}

function SectionExtras({ o }: { o: GeoObject }) {
    const c = useApp((s) => s.computed[o.id]);
    if (c?.k !== 'section') return null;
    const shape = c.curve ? c.curve.name : c.pts.length >= 3 ? classifyPolygon(c.pts) : '';
    return (
        <Section title="Thiết diện" right={c.status === 'ok' ? <span className="badge ok">{c.curve ? (c.curve.exact ? 'Chính xác' : 'Lấy mẫu') : `${c.pts.length} đỉnh`}</span> : <span className="badge warn">Suy biến</span>}>
            {shape && (
                <p className="desc">
                    Hình dạng: <b>{shape}</b> <span className="muted">(nhận dạng từ tọa độ, dung sai 10⁻⁶)</span>
                </p>
            )}
            {c.message && <p className="hint" style={{ margin: '0 0 8px' }}>{c.message}</p>}
            {c.pts.length >= 3 || c.curve ? (
                <button className="btn sm" onClick={() => quickMeasure('area', [o.id])}>
                    <Icon name="land-plot" size={15} /> Diện tích thiết diện
                </button>
            ) : null}
        </Section>
    );
}

function SolidExtras({ o }: { o: GeoObject }) {
    const c = useApp((s) => s.computed[o.id]);
    const anim = useRef<number | null>(null);
    if (c?.k !== 'solid') return null;
    const unfold = o.style.unfold ?? 0;
    const play = () => {
        if (anim.current) cancelAnimationFrame(anim.current);
        const from = unfold,
            to = unfold > 0.5 ? 0 : 1;
        const t0 = performance.now();
        const session = Math.random().toString(36).slice(2);
        const step = (t: number) => {
            const k = Math.min(1, (t - t0) / 1600);
            const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
            patchObject(o.id, { style: { unfold: from + (to - from) * e } }, to ? 'Khai triển' : 'Gấp lại', `unfold:${o.id}:${session}`);
            if (k < 1) anim.current = requestAnimationFrame(step);
            else {
                anim.current = null;
                getApp().requestFit();
            }
        };
        anim.current = requestAnimationFrame(step);
    };
    const net = c.round ? roundNet(c.round) : null;
    return (
        <>
            <Section title="Đo nhanh">
                <div className="btn-row" style={{ marginTop: 0 }}>
                    <button className="btn sm" onClick={() => quickMeasure('volume', [o.id])}>
                        <Icon name="box" size={15} /> Thể tích
                    </button>
                    <button className="btn sm" onClick={() => quickMeasure('surface', [o.id])}>
                        <Icon name="layers" size={15} /> Diện tích mặt
                    </button>
                    {(c.poly || c.round?.shape === 'sphere') && (
                        <button className="btn sm" onClick={() => quickMeasure('radius', [o.id], { which: 'circum' })}>
                            <Icon name="globe" size={15} /> Mặt cầu ngoại tiếp
                        </button>
                    )}
                </div>
            </Section>
            {c.poly && c.convex !== false && (
                <Section
                    title="Trải phẳng"
                    right={
                        <button className="btn sm" onClick={play}>
                            <Icon name={unfold > 0.5 ? 'rotate-ccw' : 'play'} size={15} /> {unfold > 0.5 ? 'Gấp lại' : 'Trải ra'}
                        </button>
                    }
                >
                    <Slider label="Mức trải" value={unfold} min={0} max={1} step={0.01} onChange={(v, final) => {
                            patchObject(o.id, { style: { unfold: v } }, 'Khai triển', final ? undefined : `unfold:${o.id}`);
                            if (final) getApp().requestFit();
                        }} />
                    {c.overlap ? <p className="hint">Ở cách trải này có mặt chồng lên nhau.</p> : null}
                </Section>
            )}
            {net && (
                <Section title="Khai triển mặt tròn xoay">
                    <p className="desc">
                        <RichText text={net.text} />
                    </p>
                </Section>
            )}
            {c.note && <p className="hint">{c.note}</p>}
        </>
    );
}

function CoordField({ value, onChange, label }: { value: NumExpr; onChange: (v: NumExpr) => void; label: string }) {
    const [text, setText] = useState(String(value));
    useEffect(() => setText(String(value)), [value]);
    return (
        <label className="coord-field">
            <span>{label}</span>
            <input
                className="input mono"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onBlur={() => {
                    const n = Number(text.replace(',', '.'));
                    onChange(text.trim() === '' ? 0 : Number.isFinite(n) ? n : text.trim());
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    e.stopPropagation();
                }}
            />
        </label>
    );
}

function PointProps({ o }: { o: GeoObject }) {
    const c = useApp((s) => s.computed[o.id]);
    const unit = useApp((s) => s.doc.settings.unitSymbol);
    const d = o.def;
    if (c?.k !== 'point') return null;
    return (
        <Section title="Tọa độ" right={<span className="badge">{d.type === 'free' || d.type === 'coords' ? 'Kéo được' : d.type === 'onPath' || d.type === 'ratio' || d.type === 'onSurface' ? 'Kéo theo ràng buộc' : 'Phụ thuộc'}</span>}>
            {d.type === 'free' || d.type === 'coords' ? (
                <div className="coord-row">
                    {(['x', 'y', 'z'] as const).map((k, i) => (
                        <CoordField
                            key={k}
                            label={k}
                            value={d.type === 'coords' ? d[k] : Math.round(d.p[i] * 1e6) / 1e6}
                            onChange={(v) => {
                                const cur: [NumExpr, NumExpr, NumExpr] = d.type === 'coords' ? [d.x, d.y, d.z] : [d.p[0], d.p[1], d.p[2]];
                                cur[i] = v;
                                patchObject(o.id, { def: { type: 'coords', x: cur[0], y: cur[1], z: cur[2] } }, `Đổi tọa độ ${o.name}`);
                            }}
                        />
                    ))}
                </div>
            ) : (
                <div className="k-inline" style={{ fontSize: 16 }}>
                    <Tex>{`${fmtName(o.name).replace(/′/g, "'")}\\left(${c.p.map(exactTex).join(';\\ ')}\\right)`}</Tex>
                </div>
            )}
            {unit && <p className="hint">Đơn vị: {unit}</p>}
            {d.type === 'ratio' && typeof d.k === 'number' && <Slider label="Tỉ số k" value={d.k} min={-1} max={2} step={0.05} onChange={(v, final) => patchObject(o.id, { def: { ...d, k: v } }, `Đổi tỉ số ${o.name}`, final ? undefined : `k:${o.id}`)} />}
            {d.type === 'onPath' && !d.expr && <Slider label="Vị trí t" value={d.t} min={0} max={1} step={0.01} onChange={(v, final) => patchObject(o.id, { def: { ...d, t: v } }, `Di chuyển ${o.name}`, final ? undefined : `t:${o.id}`)} />}
            <label className="menu-check" style={{ marginTop: 6 }}>
                <input type="checkbox" checked={!!o.locked} onChange={(e) => patchObject(o.id, { locked: e.target.checked }, e.target.checked ? 'Khoá điểm' : 'Mở khoá điểm')} />
                <span>Khoá điểm này (không kéo được)</span>
            </label>
        </Section>
    );
}

function ParamProps({ o }: { o: GeoObject }) {
    if (o.def.type !== 'param') return null;
    const d = o.def;
    return (
        <Section title="Thanh trượt">
            <Slider label={fmtName(o.name)} value={d.value} min={d.min} max={d.max} step={d.step} onChange={(v, final) => patchObject(o.id, { def: { ...d, value: v } }, `Đổi ${o.name}`, final ? undefined : `param:${o.id}`)} />
            <div className="coord-row">
                <label className="coord-field">
                    <span>min</span>
                    <NumField value={d.min} onChange={(v) => patchObject(o.id, { def: { ...d, min: Math.min(v, d.max) } }, 'Đổi khoảng')} />
                </label>
                <label className="coord-field">
                    <span>max</span>
                    <NumField value={d.max} onChange={(v) => patchObject(o.id, { def: { ...d, max: Math.max(v, d.min) } }, 'Đổi khoảng')} />
                </label>
                <label className="coord-field">
                    <span>bước</span>
                    <NumField value={d.step} onChange={(v) => v > 0 && patchObject(o.id, { def: { ...d, step: v } }, 'Đổi bước')} />
                </label>
            </div>
        </Section>
    );
}

function StyleProps({ o }: { o: GeoObject }) {
    const hasFill = ['solid', 'polygon', 'plane', 'section', 'sphere', 'locus'].includes(o.kind);
    const isLine = ['segment', 'line', 'ray', 'vector', 'circle', 'curve'].includes(o.kind);
    if (o.kind === 'param' || o.kind === 'note') return null;
    return (
        <Section title="Trình bày">
            <div className="swatches" role="radiogroup" aria-label="Màu">
                {SWATCHES.map((c) => (
                    <button key={c} role="radio" aria-checked={o.style.color === c} className={`sw ${o.style.color === c ? 'on' : ''}`} style={{ background: c }} aria-label={`Màu ${c}`} onClick={() => patchObject(o.id, { style: { color: c } }, 'Đổi màu')} />
                ))}
                {o.style.color && (
                    <button className="sw auto" title="Về màu mặc định" aria-label="Về màu mặc định" onClick={() => patchObject(o.id, { style: { color: undefined } }, 'Về màu mặc định')}>
                        <Icon name="rotate-ccw" size={14} />
                    </button>
                )}
            </div>
            {hasFill && <Slider label="Độ đậm của mặt" value={o.style.opacity ?? 0.2} min={0} max={1} step={0.02} onChange={(v, final) => patchObject(o.id, { style: { opacity: v } }, 'Đổi độ đậm', final ? undefined : `op:${o.id}`)} />}
            {isLine && <Slider label="Độ dày nét" value={o.style.width ?? 1.6} min={0.6} max={5} step={0.1} onChange={(v, final) => patchObject(o.id, { style: { width: v } }, 'Đổi độ dày', final ? undefined : `w:${o.id}`)} />}
            {o.kind === 'point' && <Slider label="Cỡ điểm" value={o.style.size ?? 5} min={2} max={10} step={0.5} onChange={(v, final) => patchObject(o.id, { style: { size: v } }, 'Đổi cỡ điểm', final ? undefined : `s:${o.id}`)} />}
            <div className="btn-row">
                {isLine && (
                    <label className="menu-check">
                        <input type="checkbox" checked={!!o.style.dashed} onChange={(e) => patchObject(o.id, { style: { dashed: e.target.checked } }, 'Đổi nét')} />
                        <span>Nét đứt</span>
                    </label>
                )}
                <label className="menu-check">
                    <input type="checkbox" checked={o.style.label !== false} onChange={(e) => patchObject(o.id, { style: { label: e.target.checked } }, 'Đổi nhãn')} />
                    <span>Hiện tên</span>
                </label>
            </div>
        </Section>
    );
}
