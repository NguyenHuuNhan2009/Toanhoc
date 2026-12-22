// Dựng hình từ đề: đọc đề tiếng Việt → tô ngay trên đề chỗ đã hiểu, liệt kê dữ kiện để soát và sửa, hình xoay được → dựng hình.
// Luật đọc chạy hoàn toàn trên máy (không gửi đề đi đâu). AI chỉ dùng cho ngôn ngữ và cần máy chủ → chưa triển khai.

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { evaluateDoc } from '../geometry-core/evaluate';
import { buildProblem } from '../natural-language/build';
import { EXAMPLES } from '../natural-language/examples';
import { parseProblem, type FactStatus, type ParsedProblem } from '../natural-language/parser';
import { questionIcon, questionText, shownFacts } from '../natural-language/words';
import { docCategory, renderDocSvg } from '../renderer-2d/thumb';
import { CATEGORY_HUE } from '../solids/catalog';
import { defaults, TEMPLATES } from '../solids/templates';
import { openDoc } from '../store/actions';
import { getApp, useApp } from '../store/store';
import { Icon } from './icons';
import { Notation } from './Notation';
import { Modal, ModalHead } from './Overlays';
import { ParamControls } from './ParamControls';
import { Preview } from './Preview';
import { ReadStatement } from './ReadStatement';

const GROUPS: { status: FactStatus; title: string; icon: string; tone: string }[] = [
    { status: 'unsupported', title: 'Chưa dùng được', icon: 'circle-x', tone: 'err' },
    { status: 'illustrative', title: 'Đề chưa cho, tạm lấy số minh họa', icon: 'triangle-alert', tone: 'warn' },
    { status: 'used', title: 'Đề cho', icon: 'circle-check', tone: 'ok' },
    { status: 'derived', title: 'Suy ra từ đề', icon: 'git-commit-horizontal', tone: 'violet' },
    { status: 'info', title: 'Ghi chú', icon: 'info', tone: 'muted' }
];

const GOALS = [
    { claim: true, title: 'Sẽ xét đúng hay sai' },
    { claim: false, title: 'Cần chứng minh, kiểm tra bằng tọa độ trên hình' }
];

export function ProblemDialog({ initial, onClose }: { initial: string; onClose: () => void }) {
    const [text, setText] = useState(initial);
    /** phần đã đọc: theo sau ô nhập một nhịp ngắn để gõ không giật */
    const [src, setSrc] = useState(initial);
    /** đang gõ đề (hiện ô nhập) hay đang xem đề đã tô */
    const [typing, setTyping] = useState(!initial);
    /** tham số người dùng chỉnh, chỉ áp dụng cho đúng đề đang đọc */
    const [edit, setEdit] = useState<{ src: string; p: Record<string, number> }>({ src: initial, p: {} });
    const ta = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        if (typing) setTimeout(() => ta.current?.focus(), 40);
    }, [typing]);
    useEffect(() => {
        if (text === src) return;
        const t = setTimeout(() => setSrc(text), 350);
        return () => clearTimeout(t);
    }, [text, src]);

    const read = useMemo(() => (src.trim() ? parseProblem(src) : null), [src]);
    const T = read?.template ? TEMPLATES[read.template] : null;
    const values = useMemo(() => (T && read ? { ...defaults(T), ...read.params, ...(edit.src === src ? edit.p : {}) } : {}), [T, read, edit, src]);
    const problem = useMemo((): ParsedProblem | null => read && { ...read, params: edit.src === src && Object.keys(edit.p).length ? values : read.params }, [read, edit, src, values]);
    const built = useMemo(() => {
        if (!problem?.recognized) return null;
        try {
            return buildProblem(problem);
        } catch {
            return null;
        }
    }, [problem]);
    const coords = !!problem && !problem.template && problem.constructions.some((c) => c.kind === 'coords');
    const facts = problem ? shownFacts(problem) : [];
    const ok = !!problem?.recognized;

    const show = (t: string) => {
        setText(t);
        setSrc(t);
        setTyping(!t);
    };

    const build = () => {
        const P = text === src ? problem : parseProblem(text);
        if (!P?.recognized) return;
        const { doc, notes } = P === problem && built ? built : buildProblem(P);
        openDoc(doc);
        const st = getApp();
        if (coords) st.setDisplay({ axes: true });
        st.setRightTab(P.questions.length || P.proofs.length ? 'inspector' : 'problem');
        const claims = P.proofs.filter((p) => p.label).length;
        const parts = [P.questions.length && `${P.questions.length} câu hỏi`, claims && `${claims} mệnh đề`, P.proofs.length - claims && `${P.proofs.length - claims} điều cần chứng minh`].filter(Boolean);
        if (notes.length) st.toast(notes[0], 'warn');
        else st.toast(`Đã dựng: ${[P.title, ...parts].join(' · ')}`, 'ok');
        onClose();
    };

    const input = (
        <textarea
            ref={ta}
            className="input pd-input"
            rows={5}
            value={text}
            aria-label="Đề bài"
            placeholder="Dán hoặc gõ đề bài, kể cả đề chép từ LaTeX. Ví dụ: Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA ⊥ (ABCD), SC tạo với đáy góc 60°. Tính khoảng cách từ A đến (SBC)."
            onChange={(e) => setText(e.target.value)}
            onPaste={() =>
                // dán xong thì đọc ngay và hiện đề đã tô
                requestAnimationFrame(() => {
                    const t = ta.current?.value ?? '';
                    if (t.trim().length < 40) return;
                    setText(t);
                    setSrc(t);
                    setTyping(false);
                })
            }
            onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) build();
            }}
        />
    );

    return (
        <Modal onClose={onClose} label="Trợ lý nhập đề" className="problem-modal">
            <ModalHead
                title="Dựng hình từ đề bài"
                sub={
                    <>
                        Đọc ngay trên máy của bạn, không gửi đề đi đâu. <span title="Cần máy chủ giữ khoá API: trang tĩnh không nhúng khoá vào giao diện">AI đọc đề: Chưa triển khai.</span>
                    </>
                }
                onClose={onClose}
            />

            {!ok ? (
                <div className="pd-body one scroll-y">
                    {input}
                    {problem?.warnings.map((w) => <Warn key={w} text={w} />)}
                    <h3>Chưa có đề? Thử một đề mẫu</h3>
                    <Samples onPick={show} />
                </div>
            ) : (
                <div className="pd-body">
                    <div className="pd-col scroll-y">
                        {typing || !problem.read ? (
                            <>
                                {input}
                                <button className="link-btn" onClick={() => show(text)}>
                                    <Icon name="eye" size={15} /> Xem đề đã đọc
                                </button>
                            </>
                        ) : (
                            <>
                                <ReadStatement read={problem.read} />
                                <button className="link-btn" onClick={() => setTyping(true)}>
                                    <Icon name="pencil" size={15} /> Sửa đề
                                </button>
                            </>
                        )}
                        {[...problem.warnings, ...(built?.notes ?? [])].map((w) => (
                            <Warn key={w} text={w} />
                        ))}
                        <div className="pd-facts" aria-live="polite">
                            {GROUPS.map((g) => {
                                const list = facts.filter((f) => f.status === g.status);
                                return list.length ? (
                                    <section key={g.status} className={`pd-group ${g.tone}`}>
                                        <h3>{g.title}</h3>
                                        <ul>
                                            {list.map((f, i) => (
                                                <li key={i}>
                                                    <Icon name={g.icon} size={16} />
                                                    <span>
                                                        <Notation text={f.text} />
                                                        {f.note && (
                                                            <span className="muted">
                                                                {' '}
                                                                (<Notation text={f.note[0].toLowerCase() + f.note.slice(1)} />)
                                                            </span>
                                                        )}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </section>
                                ) : null;
                            })}
                            {T && (
                                <details className="pd-params" open={read?.facts.some((f) => f.status === 'illustrative' && f.param) || undefined}>
                                    <summary>
                                        <Icon name="chevron-right" size={16} /> Sửa số đo trước khi dựng
                                    </summary>
                                    <ParamControls compact specs={T.params} values={values} labels={read?.labels} onChange={(k, v) => setEdit((e) => ({ src, p: { ...(e.src === src ? e.p : {}), [k]: v } }))} />
                                </details>
                            )}
                        </div>
                    </div>
                    <div className="pd-col pd-right">
                        <figure className="pd-view">
                            {built && <Preview doc={built.doc} axes={coords} label={`${problem.title}: hình xem trước, kéo để xoay`} viewKey={src} />}
                            <figcaption>
                                <b>
                                    <Notation text={problem.title} />
                                </b>
                                {problem.unit && <span>{problem.unit === 'a' ? 'kết quả theo a' : `đơn vị ${problem.unit}`}</span>}
                            </figcaption>
                        </figure>
                        {(problem.questions.length > 0 || problem.proofs.length > 0) && (
                            <div className="pd-ask">
                                {problem.questions.length > 0 && (
                                    <>
                                        <h3>Sẽ tính</h3>
                                        <ol>
                                            {problem.questions.map((q, i) => (
                                                <li key={i}>
                                                    <Icon name={questionIcon(q)} size={17} />
                                                    <span>
                                                        <Notation text={questionText(q, problem.title)} />
                                                        {built?.unsure[i] && <small className="warn">Đáp số phụ thuộc số minh họa</small>}
                                                        {built && !built.answers[i] && <small className="err">Chưa tính được câu này</small>}
                                                    </span>
                                                </li>
                                            ))}
                                        </ol>
                                    </>
                                )}
                                {GOALS.map(({ claim, title }) => {
                                    const list = problem.proofs.map((p, i) => ({ p, i })).filter(({ p }) => !!p.label === claim);
                                    return list.length ? (
                                        <Fragment key={title}>
                                            <h3>{title}</h3>
                                            <ol>
                                                {list.map(({ p, i }) => (
                                                    <li key={i}>
                                                        {p.label ? <b>{p.label})</b> : <Icon name="list-checks" size={17} />}
                                                        <span>
                                                            <Notation text={p.text} />
                                                            {built?.unsureGoals[i] && <small className="warn">Kết quả phụ thuộc số minh họa</small>}
                                                            {built && !built.goals[i]?.check && <small className="err">Chưa có cách kiểm tra điều này</small>}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ol>
                                        </Fragment>
                                    ) : null;
                                })}
                            </div>
                        )}
                        {!problem.questions.length && !problem.proofs.length && <p className="hint">Chưa thấy câu hỏi nào trong đề. Hình vẫn dựng được, bạn đo bằng công cụ trong phòng dựng.</p>}
                    </div>
                </div>
            )}
            <div className="actions">
                {text && (
                    <button className="btn ghost" onClick={() => show('')}>
                        {ok ? 'Đề khác' : 'Xoá'}
                    </button>
                )}
                <button className="btn primary big-btn" disabled={!ok} onClick={build}>
                    <Icon name="pyramid" size={18} /> Dựng hình
                </button>
            </div>
        </Modal>
    );
}

const Warn = ({ text }: { text: string }) => (
    <p className="pd-warn">
        <Icon name="triangle-alert" size={17} />
        <span>{text}</span>
    </p>
);

const drawn = new Map<string, string>();
/** hình của một đề mẫu: đọc đề, dựng hình thật rồi vẽ nhỏ */
function sampleFigure(ex: string, dark: boolean): string {
    const key = `${dark ? 1 : 0}${ex}`;
    const hit = drawn.get(key);
    if (hit != null) return hit;
    let svg = '';
    try {
        const p = parseProblem(ex);
        const { doc } = buildProblem(p);
        svg = renderDocSvg(doc, evaluateDoc(doc).computed, { w: 176, h: 148, dark, glass: true, thumb: true, axes: !p.template, tint: CATEGORY_HUE[docCategory(doc) ?? 'coord'], measures: false, uid: `ex${drawn.size}`, labelSize: 13, strokeScale: 0.85, maxLabels: 9, pad: 0.12, shadowBlur: 4 });
    } catch {
        /* không vẽ được thì để trống, đề vẫn bấm được */
    }
    drawn.set(key, svg);
    return svg;
}

/** các đề mẫu, mỗi đề kèm hình dựng từ chính đề đó (vẽ dần để hộp thoại mở ra ngay) */
function Samples({ onPick }: { onPick: (text: string) => void }) {
    const dark = useApp((s) => s.theme === 'dark');
    const [n, setN] = useState(0);
    useEffect(() => {
        if (n >= EXAMPLES.length) return;
        const raf = requestAnimationFrame(() => setN(n + 1));
        return () => cancelAnimationFrame(raf);
    }, [n]);
    return (
        <div className="pd-samples">
            {EXAMPLES.map(([tag, ex], i) => (
                <button key={tag} onClick={() => onPick(ex)}>
                    <span className="fig" dangerouslySetInnerHTML={{ __html: i < n ? sampleFigure(ex, dark) : '' }} />
                    <span>
                        <b>{tag}</b>
                        <span className="st">
                            <Notation text={ex} />
                        </span>
                    </span>
                </button>
            ))}
        </div>
    );
}
