// Trợ lý nhập đề: đọc đề tiếng Việt → dữ kiện để soát và sửa, hình xem trước → dựng hình.
// Luật đọc chạy hoàn toàn trên máy (không gửi đề đi đâu). AI chỉ dùng cho ngôn ngữ và cần máy chủ → chưa triển khai.

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { evaluateDoc } from '../geometry-core/evaluate';
import { buildProblem } from '../natural-language/build';
import { parseProblem, type FactStatus, type ParsedProblem } from '../natural-language/parser';
import { questionIcon, questionText, shownFacts } from '../natural-language/words';
import { renderDocSvg } from '../renderer-2d/thumb';
import { defaults, TEMPLATES } from '../solids/templates';
import { openDoc } from '../store/actions';
import { getApp, useApp } from '../store/store';
import { Icon } from './icons';
import { Modal } from './Overlays';
import { ParamControls } from './ParamControls';

const GROUPS: { status: FactStatus; title: string; icon: string; tone: string }[] = [
    { status: 'used', title: 'Đề cho', icon: 'circle-check', tone: 'ok' },
    { status: 'derived', title: 'Suy ra từ đề', icon: 'git-commit-horizontal', tone: 'violet' },
    { status: 'info', title: 'Ghi chú', icon: 'info', tone: 'muted' },
    { status: 'illustrative', title: 'Đề chưa cho, tạm lấy số liệu minh họa', icon: 'triangle-alert', tone: 'warn' },
    { status: 'unsupported', title: 'Chưa dùng được', icon: 'circle-x', tone: 'err' }
];

const GOALS = [
    { claim: true, title: 'Sẽ xét đúng hay sai' },
    { claim: false, title: 'Cần chứng minh (kiểm tra bằng tọa độ trên hình)' }
];

const EXAMPLES: [string, string][] = [
    ['Góc cho trước', 'Cho hình chóp S.ABC có đáy ABC là tam giác vuông cân tại B, AC = 2a. Cạnh bên SA vuông góc với đáy, góc giữa hai mặt phẳng (SBC) và (ABC) bằng 60°. Tính thể tích khối chóp S.ABC.'],
    ['Mặt bên vuông góc đáy', 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, tam giác SAB đều và nằm trong mặt phẳng vuông góc với đáy. Tính thể tích khối chóp S.ABCD và khoảng cách từ A đến mặt phẳng (SCD).'],
    ['Lăng trụ xiên', "Cho lăng trụ ABC.A'B'C' có đáy là tam giác đều cạnh a, hình chiếu của A' lên (ABC) là trung điểm của BC, cạnh bên tạo với đáy một góc 60°. Tính thể tích khối lăng trụ."],
    ['Đường thẳng chéo nhau', "Cho hình lập phương ABCD.A'B'C'D' cạnh a. Gọi M là trung điểm của BB'. Tính khoảng cách giữa hai đường thẳng AC' và BD, góc giữa D'M và mặt phẳng (ABCD)."],
    ['Góc nhị diện', 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA ⊥ (ABCD) và SA = a. Tính số đo của góc nhị diện [B, SC, D].'],
    ['Trắc nghiệm đúng sai', 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy và SA = a√2. Các mệnh đề sau đúng hay sai?\na) BC ⊥ (SAB).\nb) Góc giữa SC và (ABCD) bằng 60°.\nc) Khoảng cách từ A đến (SBD) bằng a√10/5.\nd) Thể tích khối chóp S.ABCD bằng a³√2/3.'],
    ['Mặt cầu ngoại tiếp', 'Cho hình chóp S.ABCD có đáy là hình chữ nhật với AB = 3a, BC = 4a, SA = 12a và SA vuông góc với đáy. Tính bán kính R của mặt cầu ngoại tiếp hình chóp S.ABCD.'],
    ['Tỉ số thể tích', 'Cho hình chóp S.ABC, gọi M là trung điểm của SA, N thuộc cạnh SB sao cho SN = 2NB. Tính tỉ số thể tích của khối chóp S.MNC và khối chóp S.ABC.'],
    ['Hình chóp cụt', 'Cho hình chóp cụt đều ABCD.A\'B\'C\'D\' có cạnh đáy lớn bằng 4, cạnh đáy nhỏ bằng 2 và chiều cao bằng 3. Tính thể tích khối chóp cụt và độ dài cạnh bên AA\'.'],
    ['Khối tròn xoay', 'Cho hình nón có diện tích xung quanh bằng 3πa² và bán kính đáy bằng a. Tính độ dài đường sinh và thể tích khối nón.'],
    ['Tọa độ Oxyz', 'Trong không gian Oxyz cho A(1;0;0), B(0;2;0), C(0;0;3), D(1;2;3). Tính khoảng cách từ D đến mặt phẳng (ABC) và viết phương trình mặt phẳng (ABC).']
];

export function ProblemDialog({ initial, onClose }: { initial: string; onClose: () => void }) {
    const dark = useApp((s) => s.theme === 'dark');
    const [text, setText] = useState(initial);
    /** phần đã đọc: theo sau ô nhập một nhịp ngắn để gõ không giật */
    const [src, setSrc] = useState(initial);
    /** tham số người dùng chỉnh, chỉ áp dụng cho đúng đề đang đọc */
    const [edit, setEdit] = useState<{ src: string; p: Record<string, number> }>({ src: initial, p: {} });
    const ta = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        if (!initial) setTimeout(() => ta.current?.focus(), 40);
    }, [initial]);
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
    const preview = useMemo(
        () => (built ? renderDocSvg(built.doc, evaluateDoc(built.doc).computed, { w: 440, h: 330, dark, grid: true, axes: coords, mode: 'sgk', uid: 'problem', labelSize: 16, measures: false }) : ''),
        [built, dark, coords]
    );
    const facts = problem ? shownFacts(problem) : [];

    const build = () => {
        const P = text === src ? problem : parseProblem(text);
        if (!P?.recognized) return;
        const { doc, select, notes } = P === problem && built ? built : buildProblem(P);
        openDoc(doc, select.slice(0, 1));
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
        <div className="pd-text">
            <textarea
                ref={ta}
                className="input"
                rows={5}
                value={text}
                aria-label="Đề bài"
                placeholder="Dán hoặc gõ đề bài, kể cả đề chép từ LaTeX. Ví dụ: Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA ⊥ (ABCD), SC tạo với đáy góc 60°. Tính khoảng cách từ A đến (SBC)."
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) build();
                }}
            />
            {[...(problem?.warnings ?? []), ...(built?.notes ?? [])].map((w) => (
                <p key={w} className="pd-warn">
                    <Icon name="triangle-alert" size={16} />
                    <span>{w}</span>
                </p>
            ))}
        </div>
    );

    return (
        <Modal onClose={onClose} label="Trợ lý nhập đề" className="problem-modal">
            <div className="pd-head">
                <span className="prop-head">
                    <span className="swatch">
                        <Icon name="wand-sparkles" />
                    </span>
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <h3 style={{ margin: 0 }}>Dựng hình từ đề bài</h3>
                    <p className="muted">
                        Đọc bằng luật ngay trên máy. <span title="Cần máy chủ giữ khoá API: trang tĩnh không nhúng khoá vào giao diện">AI đọc đề: Chưa triển khai.</span>
                    </p>
                </div>
                <button className="icon-btn" onClick={onClose} aria-label="Đóng">
                    <Icon name="x" />
                </button>
            </div>

            {!problem?.recognized ? (
                <div className="pd-body one scroll-y">
                    {input}
                    <div className="pd-examples">
                        <b>Đề mẫu, bấm để thử</b>
                        {EXAMPLES.map(([tag, ex]) => (
                            <button
                                key={tag}
                                onClick={() => {
                                    setText(ex);
                                    setSrc(ex);
                                }}
                            >
                                <span>{tag}</span>
                                {ex}
                            </button>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="pd-body">
                    <div className="pd-col">
                        {input}
                        <div className="pd-facts" aria-live="polite">
                            {GROUPS.map((g) => {
                                const list = facts.filter((f) => f.status === g.status);
                                return list.length ? (
                                    <section key={g.status} className={`pd-group ${g.tone}`}>
                                        <h4>{g.title}</h4>
                                        <ul>
                                            {list.map((f, i) => (
                                                <li key={i}>
                                                    <Icon name={g.icon} size={15} />
                                                    <span>
                                                        {f.text}
                                                        {f.note && <span className="muted"> ({f.note[0].toLowerCase() + f.note.slice(1)})</span>}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </section>
                                ) : null;
                            })}
                            {T && (
                                <details className="pd-params" open={read?.facts.some((f) => f.status === 'illustrative' && f.param) || undefined}>
                                    <summary>Sửa số liệu trước khi dựng</summary>
                                    <ParamControls compact specs={T.params} values={values} labels={read?.labels} onChange={(k, v) => setEdit((e) => ({ src, p: { ...(e.src === src ? e.p : {}), [k]: v } }))} />
                                </details>
                            )}
                        </div>
                    </div>
                    <div className="pd-col">
                        <figure className="pd-view">
                            <div className="builder-preview" dangerouslySetInnerHTML={{ __html: preview }} />
                            <figcaption>
                                <b>{problem.title}</b>
                                {problem.unit && <span className="muted">{problem.unit === 'a' ? 'kết quả theo a' : `đơn vị ${problem.unit}`}</span>}
                            </figcaption>
                        </figure>
                        {(problem.questions.length > 0 || problem.proofs.length > 0) && (
                            <div className="pd-ask">
                                {problem.questions.length > 0 && <h4>Sẽ tính</h4>}
                                <ol>
                                    {problem.questions.map((q, i) => (
                                        <li key={i}>
                                            <Icon name={questionIcon(q)} size={16} />
                                            <span>
                                                {questionText(q, problem.title)}
                                                {built?.unsure[i] && <small className="warn">Đáp số phụ thuộc số liệu minh họa</small>}
                                                {built && !built.answers[i] && <small className="err">Chưa tính được câu này</small>}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                                {GOALS.map(({ claim, title }) => {
                                    const list = problem.proofs.map((p, i) => ({ p, i })).filter(({ p }) => !!p.label === claim);
                                    return list.length ? (
                                        <Fragment key={title}>
                                            <h4>{title}</h4>
                                            <ol>
                                                {list.map(({ p, i }) => (
                                                    <li key={i}>
                                                        {p.label ? <b>{p.label})</b> : <Icon name="list-checks" size={16} />}
                                                        <span>
                                                            {p.text}
                                                            {built?.unsureGoals[i] && <small className="warn">Kết quả phụ thuộc số liệu minh họa</small>}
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
                        {!problem.questions.length && !problem.proofs.length && <p className="hint pd-ask">Chưa thấy câu hỏi nào trong đề. Hình vẫn dựng được, bạn đo bằng công cụ trong phòng dựng.</p>}
                    </div>
                </div>
            )}
            <div className="actions">
                {text && (
                    <button
                        className="btn ghost"
                        onClick={() => {
                            setText('');
                            setSrc('');
                            ta.current?.focus();
                        }}
                    >
                        Xoá, chọn đề mẫu
                    </button>
                )}
                <button className="btn primary" disabled={!problem?.recognized} onClick={build}>
                    <Icon name="pyramid" size={16} /> Dựng hình
                </button>
            </div>
        </Modal>
    );
}
