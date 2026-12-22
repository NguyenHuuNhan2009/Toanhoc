// Báo cáo lời giải: hình (vectơ, kiểu SGK), đề bài, giả thiết, các bước dựng, kết quả đo với công thức
// và các bước tính. In trực tiếp hoặc "Lưu dưới dạng PDF" từ hộp thoại in của trình duyệt.

import { useMemo } from 'react';
import { describe } from '../geometry-core/doc';
import { isLetterUnit } from '../geometry-core/exact';
import { isUnsure, listGoals, UNSURE } from '../relations/goals';
import { checkFact } from '../relations/relations';
import { answerHidden } from '../problems/exercise';
import { renderDocSvg } from '../renderer-2d/thumb';
import { getApp, useApp } from '../store/store';
import { BrandMark } from './Brand';
import { answerLatex } from './format';
import { Icon } from './icons';
import { Notation } from './Notation';
import { RichText, Tex, StepTex } from './Katex';
import { useSteps } from './studio/InspectorPanel';

export function Report() {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const cam = useApp((s) => s.cam);
    // phép đo có mục riêng ở phần lời giải
    const steps = useSteps().filter((s) => doc.objects[s.id]?.kind !== 'measure');
    const st = getApp();
    const svg = useMemo(
        () =>
            renderDocSvg(doc, computed, {
                w: 760,
                h: 520,
                mode: 'sgk',
                cam: { yaw: cam.yaw, pitch: cam.pitch, ortho: cam.ortho, fov: cam.fov },
                grid: false,
                axes: st.display.axes,
                uid: 'rep',
                labelSize: 17,
                background: '#ffffff'
            }),
        [doc, computed, cam, st.display.axes]
    );
    const measures = doc.order.filter((id) => doc.objects[id]?.kind === 'measure');
    const unit = doc.settings.unitSymbol;
    // mệnh đề đúng/sai và điều cần chứng minh không phải giả thiết: có mục riêng sau lời giải
    const given = doc.facts.filter((f) => !f.goal);
    const goals = useMemo(() => listGoals(doc, computed), [doc, computed]);

    return (
        <div className="report">
            <div className="report-bar no-print">
                <button className="btn" onClick={() => st.go('studio')}>
                    <Icon name="arrow-left" size={16} /> Về phòng dựng
                </button>
                <span className="tip">Muốn có tệp PDF, chọn “Lưu dưới dạng PDF” trong hộp thoại in.</span>
                <button className="btn primary" onClick={() => window.print()}>
                    <Icon name="printer" size={16} /> In / Lưu PDF
                </button>
            </div>
            <article className="report-page">
                <header className="report-head">
                    <BrandMark size={44} />
                    <div>
                        <h1>
                            <Notation text={doc.name} />
                        </h1>
                        <p>
                            MASTER GEOMETRY 3D · {new Date().toLocaleString('vi-VN', { dateStyle: 'long', timeStyle: 'short' })}
                            {unit ? ` · đơn vị ${unit}` : ''}
                        </p>
                    </div>
                </header>
                {doc.problem && (
                    <section>
                        <h2>Đề bài</h2>
                        <p className="report-problem">
                            <Notation text={doc.problem} />
                        </p>
                    </section>
                )}
                <figure className="report-figure" dangerouslySetInnerHTML={{ __html: svg }} />
                {given.length > 0 && (
                    <section>
                        <h2>Giả thiết</h2>
                        {[
                            ['Đề bài cho', given.filter((f) => f.source === 'problem')],
                            ['Ràng buộc được bảo toàn khi dựng', given.filter((f) => f.source !== 'problem')]
                        ].map(([title, list]) =>
                            (list as typeof doc.facts).length === 0 ? null : (
                                <div key={title as string}>
                                    {given.some((f) => f.source === 'problem') && <h3>{title as string}</h3>}
                                    <ul>
                                        {(list as typeof doc.facts).map((f, i) => {
                                            const c = checkFact(doc, computed, f);
                                            return (
                                                <li key={i}>
                                                    <RichText text={f.text} />
                                                    {c.status === 'broken' && <em className="warn"> (bị phá vỡ: {c.detail})</em>}
                                                    {c.status === 'near' && <em className="warn"> (chỉ gần đúng)</em>}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>
                            )
                        )}
                    </section>
                )}
                {steps.length > 0 && (
                    <section>
                        <h2>Các bước dựng</h2>
                        <ol>
                            {steps.map((s) => (
                                <li key={s.id}>
                                    <RichText text={describe(doc, doc.objects[s.id])} />
                                </li>
                            ))}
                        </ol>
                    </section>
                )}
                {measures.length > 0 && (
                    <section>
                        <h2>Lời giải và kết quả</h2>
                        {isLetterUnit(unit) && (
                            <p className="muted">
                                Các bước tính trên tọa độ với {unit} = 1; kết quả cuối ghi kèm đơn vị {unit}.
                            </p>
                        )}
                        {measures.map((id, k) => {
                            const c = computed[id];
                            if (c?.k !== 'measure') return null;
                            const r = c.result;
                            if (answerHidden(doc, id))
                                return (
                                    <div className="report-measure" key={id}>
                                        <h3>
                                            {k + 1}. <Notation text={doc.objects[id].caption ?? r.title} />
                                        </h3>
                                        <p className="report-answer blank">Đáp số: ……………………………… (đang ẩn: chế độ Thử sức)</p>
                                    </div>
                                );
                            const claim = goals.find((g) => g.claim && g.measures.includes(id));
                            return (
                                <div className="report-measure" key={id}>
                                    <h3>
                                        {claim ? `Mệnh đề ${claim.label}` : k + 1}. <Notation text={r.title} />
                                    </h3>
                                    {!r.ok ? (
                                        <p className="warn">{r.reason}</p>
                                    ) : (
                                        <>
                                            {r.formula && <Tex display>{r.formula}</Tex>}
                                            {r.steps.map((s, i) => (
                                                <p key={i} className="report-step">
                                                    <StepTex>{s}</StepTex>
                                                </p>
                                            ))}
                                            <p className="report-answer">
                                                Kết quả: <Tex>{answerLatex(r, unit)}</Tex>
                                            </p>
                                            {isUnsure(doc.objects[id]) && <p className="warn">{UNSURE[0].toUpperCase() + UNSURE.slice(1)} (đề chưa cho đủ).</p>}
                                            {r.data.length > 0 && <p className="muted">
                                                    Dữ kiện dùng: <Notation text={r.data.join('; ')} />
                                                </p>}
                                            {r.note && <p className="muted">{r.note}</p>}
                                        </>
                                    )}
                                </div>
                            );
                        })}
                    </section>
                )}
                {[
                    ['Mệnh đề đúng hay sai', goals.filter((g) => g.claim)] as const,
                    ['Cần chứng minh', goals.filter((g) => !g.claim)] as const
                ].map(([title, list]) =>
                    list.length === 0 ? null : (
                        <section key={title}>
                            <h2>{title}</h2>
                            <ul className="report-goals">
                                {list.map((g, i) => (
                                    <li key={i}>
                                        <span>
                                            {g.label && `${g.label}) `}
                                            <RichText text={g.text} />
                                            {g.why && (
                                                <span className="muted">
                                                    {' '}
                                                    (<RichText text={g.why} />)
                                                </span>
                                            )}
                                        </span>
                                        <b className={g.tone === 'err' ? 'bad' : g.tone === 'ok' ? 'good' : 'warn'}>{g.word}</b>
                                    </li>
                                ))}
                            </ul>
                            {!list[0].claim && <p className="muted">Kiểm tra bằng tọa độ trên hình; bài làm vẫn cần lập luận chứng minh.</p>}
                        </section>
                    )
                )}
                <footer className="report-foot">Kết quả số được tính từ tọa độ với độ chính xác kép; dạng chính xác (căn, phân số, π) được nhận dạng khi sai số &lt; 10⁻⁹.</footer>
            </article>
        </div>
    );
}
