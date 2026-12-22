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
import { Notation } from '../Notation';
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
                            <Icon className="ic warn" name="triangle-alert" size={16} />
                            <span>Phát hiện phụ thuộc vòng: {cycle.map((id) => doc.objects[id]?.name).join(' → ')}</span>
                        </div>
                    )}
                    {undef.map((id) => (
                        <button className="fact" key={id} onClick={() => st.select([id])}>
                            <Icon className="ic warn" name="circle-dot-dashed" size={16} />
                            <span>
                                <b>{fmtName(doc.objects[id].name)}</b> không xác định: {(computed[id] as { reason: string }).reason}
                            </span>
                        </button>
                    ))}
                    {broken.map(({ f, chk }, i) => (
                        <div className="fact" key={`b${i}`}>
                            <Icon className="ic warn" name="triangle-alert" size={16} />
                            <span>
                                Giả thiết {chk.status === 'near' ? 'chỉ gần đúng' : 'bị phá vỡ'}: <RichText text={f.text} /> <span className="muted">({chk.detail})</span>
                            </span>
                        </div>
                    ))}
                </Section>
            )}

            <GoalSections />

            <Section title="Kết quả tính">
                {measures.length === 0 && (
                    <p className="hint">
                        Chưa có phép tính nào. Chọn <b>Đo</b> ở thanh công cụ, hoặc chọn khối rồi dùng <b>Đo nhanh</b> trong bảng Thuộc tính.
                    </p>
                )}
                {measures.map((id, i) => (
                    <MeasureCard key={id} id={id} on={selection.includes(id)} first={i === 0} />
                ))}
                {measures.length > 0 && isLetterUnit(doc.settings.unitSymbol) && (
                    <p className="hint">
                        Các bước tính trên tọa độ với {doc.settings.unitSymbol} = 1; kết quả ghi kèm đơn vị {doc.settings.unitSymbol}.
                    </p>
                )}
            </Section>

            <Section title="Giả thiết và quan hệ">
                {facts.length === 0 && <p className="hint">Không có giả thiết ràng buộc.</p>}
                {facts.map(({ f, chk }, i) => {
                    const ui = FACT_UI[chk.status];
                    return (
                        <div className="fact" key={i} title={chk.detail}>
                            <Icon className={`ic ${ui.cls}`} name={ui.icon} size={17} />
                            <span>
                                <RichText text={f.text} />
                                <small>
                                    {chk.status !== 'info' && `${ui.label} · `}
                                    {f.source === 'template' ? (chk.status === 'ok' ? (doc.settings.mode === 'free' ? 'kiểm tra bằng tọa độ' : 'có sẵn từ phép dựng') : chk.detail) : f.source === 'problem' ? 'từ đề bài' : 'bạn thêm vào'}
                                </small>
                            </span>
                        </div>
                    );
                })}
            </Section>

            <Section
                title="Các bước dựng"
                right={
                    <button className="btn sm" onClick={() => setPlaying(!playing)} disabled={steps.length < 2}>
                        <Icon name={playing ? 'pause' : 'play'} size={15} /> {playing ? 'Dừng' : 'Xem dựng'}
                    </button>
                }
            >
                {steps.length > 1 && (
                    <div className="param" style={{ gridTemplateColumns: '1fr auto', marginBottom: 4 }}>
                        <label>
                            Bước {curStep}/{steps.length}
                        </label>
                        {stepLimit != null && (
                            <button className="link-btn" onClick={() => st.setDisplay({ stepLimit: undefined })}>
                                Hiện tất cả
                            </button>
                        )}
                        <input type="range" min={1} max={steps.length} step={1} value={curStep} style={{ ['--p' as string]: `${((curStep - 1) / Math.max(1, steps.length - 1)) * 100}%` }} onChange={(e) => setStep(Number(e.target.value))} aria-label="Bước dựng" />
                    </div>
                )}
                {steps.map((s, k) => {
                    const o = doc.objects[s.id];
                    return (
                        <div key={s.id} className={`step ${k === 0 ? 'first' : ''} ${k + 1 === steps.length ? 'last' : ''} ${stepLimit != null && k + 1 === curStep ? 'now' : ''} ${k + 1 > curStep ? 'future' : ''}`} onClick={() => st.select([s.id])}>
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

/** "Góc giữa SC và (ABCD)" và "Góc giữa đường thẳng SC và mặt phẳng (ABCD)" là một: khỏi ghi hai lần */
const bare = (t: string) =>
    t
        .toLowerCase()
        .replace(/đường thẳng|mặt phẳng|đoạn thẳng|khối đa diện|khối chóp|khối lăng trụ|hình chóp|khối|hình|điểm|hai|số đo|tính|của/g, ' ')
        .replace(/[\s,.]+/g, ' ')
        .trim();

function MeasureCard({ id, on, first }: { id: Id; on: boolean; first: boolean }) {
    const o = useApp((s) => s.doc.objects[id]);
    const c = useApp((s) => s.computed[id]);
    const unit = useApp((s) => s.doc.settings.unitSymbol);
    const hidden = useApp((s) => answerHidden(s.doc, id));
    const st = getApp();
    const [open, setOpen] = useState(first || on);
    const card = useRef<HTMLElement>(null);
    // chọn phép đo trên hình hoặc bấm "Cách tính": mở lời giải của nó và đưa vào tầm nhìn
    useEffect(() => {
        if (!on) return;
        setOpen(true);
        requestAnimationFrame(() => card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    }, [on]);
    if (!o) return null;
    if (c?.k !== 'measure') return null;
    const r = c.result;
    if (hidden) {
        // chế độ Thử sức: chưa lộ đáp số
        return (
            <article className={`measure-card locked ${on ? 'on' : ''}`} ref={card}>
                <div className="mc-head">
                    <button className="mc-title" onClick={() => st.select([id])}>
                        <Notation text={o.caption ?? r.title} />
                    </button>
                </div>
                <p className="hint" style={{ margin: '2px 0 0' }}>
                    <Icon name="lock" size={14} /> Đáp số đang ẩn để bạn tự giải.
                </p>
                <div className="btn-row">
                    <button className="btn sm primary" onClick={() => st.setRightTab('problem')}>
                        <Icon name="pencil" size={15} /> Trả lời
                    </button>
                    <button className="btn sm" onClick={() => revealAnswers([id])}>
                        <Icon name="eye" size={15} /> Xem lời giải
                    </button>
                </div>
            </article>
        );
    }
    const work = r.ok && (r.formula || r.steps.length > 0 || r.check || r.data.length > 0);
    return (
        <article className={`measure-card ${on ? 'on' : ''}`} ref={card}>
            <div className="mc-head">
                <button className="mc-title" onClick={() => st.select(on ? [] : [id])} title="Tô sáng trên hình">
                    <Notation text={r.title} />
                </button>
                <button className="icon-btn" onClick={() => deleteObjects([id])} aria-label={`Xoá phép đo ${r.title}`} title="Xoá phép đo">
                    <Icon name="trash-2" size={15} />
                </button>
            </div>
            {o.caption && bare(o.caption) !== bare(r.title) && <p className="hint" style={{ margin: '0 0 2px' }}>{o.caption}</p>}
            {!r.ok ? (
                <p className="hint" style={{ margin: '4px 0 0', color: 'var(--warn)' }}>
                    {r.reason}
                </p>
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
                    {r.note && <p className="hint">{r.note}</p>}
                    {work && (
                        <button className="mc-more" aria-expanded={open} onClick={() => setOpen(!open)}>
                            <Icon name="chevron-right" size={15} /> Các bước tính
                        </button>
                    )}
                    {work && open && (
                        <div className="mc-work">
                            {r.formula && (
                                <div className="formula">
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
                                    <Icon name="circle-check" size={14} />
                                    <span>
                                        Tính lại bằng cách chia khối thành các tứ diện: <Tex className="k-inline">{r.check}</Tex>
                                    </span>
                                </p>
                            )}
                            {r.data.length > 0 && (
                                <div className="data-used">
                                    <b>Dữ kiện đã dùng</b>
                                    <ul>
                                        {r.data.map((d, i) => (
                                            <li key={i}>
                                                <RichText text={d} />
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}
        </article>
    );
}
