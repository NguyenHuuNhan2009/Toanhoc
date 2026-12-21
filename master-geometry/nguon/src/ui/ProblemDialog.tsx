// Trợ lý nhập đề: đọc đề tiếng Việt → dữ kiện có thể sửa → dựng hình.
// Luật đọc chạy hoàn toàn trên máy (không gửi đề đi đâu). AI chỉ dùng cho ngôn ngữ và cần máy chủ → chưa triển khai.

import { useEffect, useMemo, useRef, useState } from 'react';
import { buildProblem } from '../natural-language/build';
import { parseProblem, type FactStatus, type ParsedProblem, type PRef } from '../natural-language/parser';
import { defaults, TEMPLATES } from '../solids/templates';
import { openDoc } from '../store/actions';
import { getApp } from '../store/store';
import { Icon } from './icons';
import { Modal } from './Overlays';
import { ParamControls } from './ParamControls';

const BADGE: Record<FactStatus, [string, string]> = {
    used: ['ok', 'Đã dùng'],
    derived: ['violet', 'Suy ra'],
    illustrative: ['warn', 'Minh họa'],
    unsupported: ['err', 'Chưa hỗ trợ'],
    info: ['', 'Ghi chú']
};

const EXAMPLES = [
    'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA vuông góc với mặt phẳng đáy và SA = a√2. Tính góc giữa SC và mặt phẳng (ABCD). Tính khoảng cách từ A đến mặt phẳng (SBD).',
    "Cho hình lập phương ABCD.A'B'C'D' cạnh a. Tính khoảng cách giữa hai đường thẳng AC' và BD.",
    'Cho hình chóp tứ giác đều S.ABCD có cạnh đáy bằng a, cạnh bên bằng 2a. Tính thể tích khối chóp S.ABCD.',
    "Cho lăng trụ đứng ABC.A'B'C' có đáy là tam giác đều cạnh a, AA' = a√3. Gọi M là trung điểm của BC. Tính góc giữa A'M và mặt phẳng (ABC).",
    'Cho tứ diện đều ABCD cạnh a. Gọi M thuộc cạnh AB sao cho AM = 2MB. Tính thể tích khối tứ diện MBCD.',
    'Cho hình nón có bán kính đáy r = 3 và đường sinh l = 5. Tính thể tích khối nón.',
    'Trong không gian Oxyz cho A(1;0;0), B(0;2;0), C(0;0;3), D(1;2;3). Tính khoảng cách từ D đến mặt phẳng (ABC).'
];

const refText = (r: PRef | null): string => {
    if (!r) return 'khối chính';
    switch (r.type) {
        case 'point':
            return r.name;
        case 'line':
            return r.a + r.b;
        case 'plane':
            return `(${r.pts.join('')})`;
        case 'base':
            return 'mặt đáy';
        case 'solid':
            return r.name;
    }
};

export function ProblemDialog({ initial, onClose }: { initial: string; onClose: () => void }) {
    const [text, setText] = useState(initial);
    const [parsed, setParsed] = useState<ParsedProblem | null>(() => (initial.trim() ? parseProblem(initial) : null));
    const [params, setParams] = useState<Record<string, number>>(() => (parsed ? parsed.params : {}));
    const ta = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        if (!initial) setTimeout(() => ta.current?.focus(), 40);
    }, [initial]);

    const analyze = (src = text) => {
        const P = parseProblem(src);
        setParsed(P);
        setParams(P.params);
    };
    const T = parsed?.template ? TEMPLATES[parsed.template] : null;
    const values = useMemo(() => (T ? { ...defaults(T), ...params } : {}), [T, params]);

    const build = () => {
        if (!parsed) return;
        const P: ParsedProblem = { ...parsed, params: values };
        const { doc, select, notes } = buildProblem(P);
        openDoc(doc, select.slice(0, 1));
        const st = getApp();
        st.setRightTab(P.questions.length ? 'inspector' : 'problem');
        if (notes.length) st.toast(notes[0], 'warn');
        else st.toast(`Đã dựng: ${P.title}${P.questions.length ? ` · ${P.questions.length} câu hỏi` : ''}`, 'ok');
        onClose();
    };

    return (
        <Modal onClose={onClose} label="Trợ lý nhập đề" className="problem-modal">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span className="prop-head">
                    <span className="swatch">
                        <Icon name="wand-sparkles" />
                    </span>
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <h3 style={{ margin: 0 }}>Dựng hình từ đề bài</h3>
                    <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
                        Đọc bằng luật ngay trên máy — dữ kiện thiếu được đánh dấu <b>Minh họa</b>, không tự bịa.
                    </p>
                </div>
                <button className="icon-btn" onClick={onClose} aria-label="Đóng">
                    <Icon name="x" />
                </button>
            </div>
            <div className="scroll-y" style={{ minHeight: 0, margin: '0 -4px', padding: '0 4px' }}>
                <textarea
                    ref={ta}
                    className="input"
                    rows={4}
                    value={text}
                    placeholder="Dán đề bài, ví dụ: Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA ⊥ (ABCD), SA = a√3. Tính góc giữa SC và (ABCD)."
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) analyze();
                    }}
                />
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '8px 0', flexWrap: 'wrap' }}>
                    <button className="btn primary sm" onClick={() => analyze()} disabled={!text.trim()}>
                        <Icon name="scan-eye" size={16} /> Phân tích đề
                    </button>
                    <span className="badge" title="Cần máy chủ giữ khoá API — trang tĩnh không nhúng khoá vào giao diện">
                        <Icon name="sparkles" size={12} /> AI hỗ trợ ngôn ngữ: Chưa triển khai (cần máy chủ)
                    </span>
                </div>
                {!parsed && (
                    <div className="group">
                        <div className="gh">
                            <b>Đề mẫu — bấm để thử</b>
                        </div>
                        {EXAMPLES.map((ex) => (
                            <button
                                key={ex}
                                className="tool-item"
                                style={{ alignItems: 'flex-start', lineHeight: 1.45 }}
                                onClick={() => {
                                    setText(ex);
                                    analyze(ex);
                                }}
                            >
                                <Icon name="file-text" size={16} />
                                <span>{ex}</span>
                            </button>
                        ))}
                    </div>
                )}
                {parsed && (
                    <>
                        {parsed.warnings.map((w) => (
                            <div key={w} className="fact">
                                <Icon className="ic" name="triangle-alert" size={16} />
                                <span style={{ color: 'var(--warn)' }}>{w}</span>
                            </div>
                        ))}
                        {parsed.recognized && (
                            <div className="group">
                                <div className="gh">
                                    <b>Nhận dạng</b>
                                    <span className="badge violet">{parsed.title}</span>
                                </div>
                                {parsed.unit && (
                                    <p className="muted" style={{ margin: '0 0 6px', fontSize: 12.5 }}>
                                        Đơn vị độ dài theo <b>a</b> (dựng với a = 1, kết quả hiển thị theo a, a², a³).
                                    </p>
                                )}
                                {parsed.facts.map((f, i) => (
                                    <div key={i} className="fact">
                                        <span className={`badge ${BADGE[f.status][0]}`} style={{ flex: 'none' }}>
                                            {BADGE[f.status][1]}
                                        </span>
                                        <span>
                                            {f.text}
                                            {f.note && <span className="muted"> — {f.note}</span>}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                        {T && (
                            <details className="group" open={parsed.facts.some((f) => f.status === 'illustrative')}>
                                <summary style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 600, color: 'var(--text-2)' }}>Sửa tham số trước khi dựng</summary>
                                <ParamControls compact specs={T.params} values={values} onChange={(k, v) => setParams((p) => ({ ...p, [k]: v }))} />
                            </details>
                        )}
                        {(parsed.constructions.length > 0 || parsed.questions.length > 0) && (
                            <div className="group">
                                <div className="gh">
                                    <b>Sẽ dựng & tính</b>
                                </div>
                                {parsed.constructions
                                    .filter((c) => c.kind !== 'coords')
                                    .map((c, i) => (
                                        <div key={`c${i}`} className="fact">
                                            <Icon className="ic" name="circle-dot" size={15} />
                                            <span>
                                                {c.name}:{' '}
                                                {c.kind === 'midpoint'
                                                    ? `trung điểm ${c.a}${c.b}`
                                                    : c.kind === 'centroid'
                                                      ? `trọng tâm ${c.pts.join('')}`
                                                      : c.kind === 'project'
                                                        ? `hình chiếu của ${c.p} lên ${refText(c.target)}`
                                                        : c.kind === 'intersect'
                                                          ? `giao của ${c.l1.join('')} và ${c.l2.join('')}`
                                                          : c.kind === 'ratio'
                                                            ? `${c.a}${c.name} = ${Math.round(c.k * 1000) / 1000}·${c.a}${c.b}`
                                                            : c.kind === 'center'
                                                              ? `tâm ${c.of || 'đáy'}`
                                                              : ''}
                                            </span>
                                        </div>
                                    ))}
                                {parsed.questions.map((q, i) => (
                                    <div key={`q${i}`} className="fact">
                                        <Icon className="ic" name={q.kind === 'angle' ? 'triangle-right' : q.kind === 'volume' ? 'box' : 'ruler'} size={15} />
                                        <span>
                                            {q.kind === 'distance' ? `Khoảng cách ${refText(q.a)} ↔ ${refText(q.b)}` : q.kind === 'angle' ? `Góc giữa ${refText(q.a)} và ${refText(q.b)}` : q.kind === 'volume' ? `Thể tích ${refText(q.of)}` : q.text}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
            <div className="actions">
                {parsed && (
                    <button className="btn ghost" onClick={() => setParsed(null)}>
                        Đề mẫu
                    </button>
                )}
                <button className="btn primary" disabled={!parsed?.recognized} onClick={build}>
                    <Icon name="pyramid" size={16} /> Dựng hình
                </button>
            </div>
        </Modal>
    );
}
