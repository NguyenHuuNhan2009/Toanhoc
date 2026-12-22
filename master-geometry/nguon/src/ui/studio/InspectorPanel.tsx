// Geometry Inspector: giả thiết + mức độ chắc chắn, kết quả đo có lời giải, các bước dựng (xem từng bước), cảnh báo.

import { answerHidden } from '../../problems/exercise';
import { useEffect, useMemo, useRef, useState } from 'react';
import { describe } from '../../geometry-core/doc';
import { isLetterUnit } from '../../geometry-core/exact';
import type { Id } from '../../geometry-core/types';
import { checkFact } from '../../relations/relations';
import { fmtName } from '../../renderer-2d/scene';
import { deleteObjects, revealAnswers } from '../../store/actions';
import { getApp, useApp } from '../../store/store';
import { answerLatex, valueLatex } from '../format';
import { Icon } from '../icons';
import { RichText, Tex, StepTex } from '../Katex';
import { Empty, Section } from './common';
import { GoalSections } from './Goals';

const FACT_UI = {
    ok: { icon: 'circle-check', cls: 'ok', label: 'Thỏa' },
    near: { icon: 'triangle-alert', cls: 'warn', label: 'Gần đúng' },
    broken: { icon: 'triangle-alert', cls: 'err', label: 'Bị phá vỡ' },
    missing: { icon: 'circle-dot-dashed', cls: '', label: 'Thiếu' },
    info: { icon: 'info', cls: '', label: 'Mô tả' }
} as const;

export function useSteps() {
    const doc = useApp((s) => s.doc);
    return useMemo(() => {
        const idx: number[] = [];
        doc.order.forEach((id, i) => {
            const o = doc.objects[id];
            if (!o || o.aux || o.def.type === 'vertex' || (o.group && doc.objects[o.group])) return;
            idx.push(i);
        });
        return idx.map((i, k) => ({ id: doc.order[i], limit: k + 1 < idx.length ? idx[k + 1] : doc.order.length }));
    }, [doc]);
}

export function InspectorPanel() {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const cycle = useApp((s) => s.cycle);
    const selection = useApp((s) => s.selection);
    const stepLimit = useApp((s) => s.display.stepLimit);
    const st = getApp();
    const steps = useSteps();
    const measures = doc.order.filter((id) => doc.objects[id]?.kind === 'measure');
    const undef = doc.order.filter((id) => computed[id]?.k === 'undef' && doc.objects[id]?.visible);
    // mệnh đề đúng/sai, điều cần chứng minh không phải giả thiết: hiện ở mục riêng, sai cũng không phải cảnh báo
    const facts = doc.facts.filter((f) => !f.goal).map((f) => ({ f, chk: checkFact(doc, computed, f) }));
    const broken = facts.filter((x) => x.chk.status === 'broken' || x.chk.status === 'near');
    const [playing, setPlaying] = useState(false);
    const timer = useRef<number | null>(null);
    const curStep = stepLimit == null ? steps.length : Math.max(1, steps.findIndex((s) => s.limit >= stepLimit) + 1);

    useEffect(() => () => void (timer.current && clearInterval(timer.current)), []);
    useEffect(() => {
        if (!playing) {
            if (timer.current) clearInterval(timer.current);
            timer.current = null;
            return;
        }
        let k = 1;
        st.setDisplay({ stepLimit: steps[0]?.limit });
        timer.current = window.setInterval(() => {
            k++;
            if (k > steps.length) {
                setPlaying(false);
                getApp().setDisplay({ stepLimit: undefined });
                return;
            }
            getApp().setDisplay({ stepLimit: steps[k - 1].limit });
        }, 900);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [playing]);

    const setStep = (k: number) => st.setDisplay({ stepLimit: k >= steps.length ? undefined : steps[Math.max(0, k - 1)].limit });

    if (!doc.order.length) return <Empty icon="list-checks" title="Chưa có gì để kiểm tra" text="Dựng hình hoặc mở một mẫu trong thư viện; Inspector sẽ liệt kê giả thiết, các bước dựng và kết quả đo." />;

    return (
        <>
            {(cycle.length > 0 || undef.length > 0 || broken.length > 0) && (
                <Section title="Cảnh báo" right={<span className="badge warn">{cycle.length + undef.length + broken.length}</span>}>
                    {cycle.length > 0 && (
                        <div className="fact">
                            <Icon className="ic" name="triangle-alert" size={15} />
                            <span>Phát hiện phụ thuộc vòng: {cycle.map((id) => doc.objects[id]?.name).join(' → ')}</span>
                        </div>
                    )}
                    {undef.map((id) => (
                        <div className="fact" key={id} onClick={() => st.select([id])} style={{ cursor: 'pointer' }}>
                            <Icon className="ic" name="circle-dot-dashed" size={15} />
                            <span>
                                <b>{fmtName(doc.objects[id].name)}</b> không xác định: {(computed[id] as { reason: string }).reason}
                            </span>
                        </div>
                    ))}
                    {broken.map(({ f, chk }, i) => (
                        <div className="fact" key={`b${i}`}>
                            <Icon className="ic" name="triangle-alert" size={15} />
                            <span>
                                Giả thiết {chk.status === 'near' ? 'chỉ gần đúng' : 'bị phá vỡ'}: <RichText text={f.text} /> <span className="muted mono">({chk.detail})</span>
                            </span>
                        </div>
                    ))}
                </Section>
            )}

            <GoalSections />

            <Section title={`Kết quả tính (${measures.length})`}>
                {measures.length > 0 && isLetterUnit(doc.settings.unitSymbol) && (
                    <p className="hint" style={{ margin: '0 0 6px' }}>
                        Các bước tính trên tọa độ với {doc.settings.unitSymbol} = 1; kết quả cuối ghi kèm đơn vị {doc.settings.unitSymbol}.
                    </p>
                )}
                {measures.length === 0 && <p className="muted" style={{ margin: 0, fontSize: 13 }}>Chưa có phép đo. Dùng nhóm công cụ <b>Đo đạc</b> hoặc nút <b>Đo nhanh</b> ở bảng Thuộc tính của khối.</p>}
                {measures.map((id) => (
                    <MeasureCard key={id} id={id} on={selection.includes(id)} />
                ))}
            </Section>

            <Section title="Giả thiết & quan hệ">
                {facts.length === 0 && <p className="muted" style={{ margin: 0, fontSize: 13 }}>Không có giả thiết ràng buộc.</p>}
                {facts.map(({ f, chk }, i) => {
                    const ui = FACT_UI[chk.status];
                    return (
                        <div className="fact" key={i} title={chk.detail}>
                            <span className={`badge ${ui.cls}`} style={{ flex: 'none' }}>
                                <Icon name={ui.icon} size={12} /> {ui.label}
                            </span>
                            <span style={{ minWidth: 0 }}>
                                <RichText text={f.text} />
                                <span className="muted" style={{ display: 'block', fontSize: 11.5 }}>
                                    {f.source === 'template' ? (chk.status === 'ok' ? (doc.settings.mode === 'free' ? 'Kiểm tra từ tọa độ' : 'Đảm bảo bởi phép dựng · kiểm lại từ tọa độ') : chk.detail) : f.source === 'problem' ? 'Từ đề bài' : 'Người dùng thêm'}
                                </span>
                            </span>
                        </div>
                    );
                })}
            </Section>

            <Section
                title={`Các bước dựng (${steps.length})`}
                right={
                    <span style={{ display: 'flex', gap: 4 }}>
                        <button className="btn sm" onClick={() => setPlaying(!playing)} disabled={steps.length < 2}>
                            <Icon name={playing ? 'pause' : 'play'} size={14} /> {playing ? 'Dừng' : 'Xem từng bước'}
                        </button>
                    </span>
                }
            >
                {steps.length > 1 && (
                    <div className="param" style={{ gridTemplateColumns: '1fr auto' }}>
                        <label>
                            Bước {curStep}/{steps.length}
                        </label>
                        {stepLimit != null ? (
                            <button className="btn sm ghost" onClick={() => st.setDisplay({ stepLimit: undefined })}>
                                Hiện tất cả
                            </button>
                        ) : (
                            <span />
                        )}
                        <input type="range" min={1} max={steps.length} step={1} value={curStep} style={{ ['--p' as string]: `${((curStep - 1) / Math.max(1, steps.length - 1)) * 100}%` }} onChange={(e) => setStep(Number(e.target.value))} aria-label="Bước dựng" />
                    </div>
                )}
                {steps.map((s, k) => {
                    const o = doc.objects[s.id];
                    return (
                        <div key={s.id} className={`step ${k + 1 > curStep ? 'future' : ''}`} onClick={() => st.select([s.id])} style={{ cursor: 'pointer' }}>
                            <span className="n">{k + 1}</span>
                            <span>
                                <RichText text={describe(doc, o)} />
                            </span>
                        </div>
                    );
                })}
            </Section>
        </>
    );
}

function MeasureCard({ id, on }: { id: Id; on: boolean }) {
    const o = useApp((s) => s.doc.objects[id]);
    const c = useApp((s) => s.computed[id]);
    const unit = useApp((s) => s.doc.settings.unitSymbol);
    const hidden = useApp((s) => answerHidden(s.doc, id));
    const st = getApp();
    const [open, setOpen] = useState(true);
    const card = useRef<HTMLDivElement>(null);
    // chọn phép đo trên hình hoặc bấm "Cách tính": đưa lời giải của nó vào tầm nhìn
    useEffect(() => {
        if (on) card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, [on]);
    if (!o) return null;
    if (c?.k !== 'measure') return null;
    const r = c.result;
    if (hidden) {
        // chế độ Thử sức: chưa lộ đáp số
        return (
            <div className={`measure-card locked ${on ? 'on' : ''}`} ref={card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Icon name="lock" size={14} />
                    <b style={{ flex: 1, fontSize: 13.5, cursor: 'pointer' }} onClick={() => st.select([id])}>
                        {o.caption ?? r.title}
                    </b>
                </div>
                <p className="muted" style={{ margin: '6px 0 8px', fontSize: 12.5 }}>
                    Đáp số đang ẩn để bạn tự giải (chế độ Thử sức).
                </p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button className="btn sm primary" onClick={() => st.setRightTab('problem')}>
                        <Icon name="pencil" size={13} /> Trả lời
                    </button>
                    <button className="btn sm" onClick={() => revealAnswers([id])}>
                        <Icon name="eye" size={13} /> Xem lời giải
                    </button>
                </div>
            </div>
        );
    }
    return (
        <div className={`measure-card ${on ? 'on' : ''}`} ref={card}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <b style={{ flex: 1, fontSize: 13.5, cursor: 'pointer' }} onClick={() => st.select([id])}>
                    {r.title}
                </b>
                <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => setOpen(!open)} aria-label={open ? 'Thu gọn' : 'Mở rộng'}>
                    <Icon name={open ? 'chevron-down' : 'chevron-right'} size={15} />
                </button>
                <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => deleteObjects([id])} aria-label="Xoá phép đo">
                    <Icon name="trash-2" size={14} />
                </button>
            </div>
            {o.caption && o.caption.toLowerCase() !== r.title.toLowerCase() && (
                <div className="muted" style={{ fontSize: 12 }}>
                    {o.caption}
                </div>
            )}
            {!r.ok ? (
                <p style={{ color: 'var(--warn)', margin: '6px 0 0', fontSize: 13 }}>{r.reason}</p>
            ) : (
                <>
                    <div className="big">
                        <Tex>{answerLatex(r, unit)}</Tex>
                    </div>
                    {r.extra && r.extra.length > 0 && (
                        <div className="extra-row">
                            {r.extra.map((x) => (
                                <span key={x.label} className="k-inline">
                                    <Tex>{`${x.label} = ${valueLatex(x.value, x.dim, unit, x.allowPi, x.trig)}`}</Tex>
                                </span>
                            ))}
                        </div>
                    )}
                    {r.note && <p className="muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>{r.note}</p>}
                    {open && (
                        <>
                            {r.formula && (
                                <div className="formula">
                                    <span className="label">Công thức</span>
                                    <Tex display>{r.formula}</Tex>
                                </div>
                            )}
                            {r.steps.length > 0 && (
                                <ol className="steps">
                                    {r.steps.map((s, i) => (
                                        <li key={i}>
                                            <StepTex>{s}</StepTex>
                                        </li>
                                    ))}
                                </ol>
                            )}
                            {r.check && (
                                <p className="recheck">
                                    <Icon name="circle-check" size={13} />
                                    <span>
                                        Tính lại bằng cách chia khối thành các tứ diện: <Tex className="k-inline">{r.check}</Tex>
                                    </span>
                                </p>
                            )}
                            {r.data.length > 0 && (
                                <div className="data-used">
                                    <span className="label">Dữ kiện đã dùng</span>
                                    <ul>
                                        {r.data.map((d, i) => (
                                            <li key={i}>
                                                <RichText text={d} />
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </>
                    )}
                </>
            )}
        </div>
    );
}
