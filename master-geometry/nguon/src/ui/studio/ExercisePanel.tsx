// Tab Đề bài của một bài trong ngân hàng VD–VDC: chế độ "Thử sức".
// Học sinh tự tính, nhập đáp số → chấm ngay; đúng hoặc chọn "Xem lời giải" thì mới hiện đáp số, nét dựng và lời giải từng bước.

import { useEffect, useRef, useState } from 'react';
import { inputHint, parseExpr, type Verdict } from '../../problems/answer';
import { BANK, bankById, TOPICS } from '../../problems/bank';
import { exerciseProgress, questionState } from '../../problems/exercise';
import { openBankItem, restartExercise, revealAnswers, submitAnswer, toggleExerciseHint } from '../../store/actions';
import { getApp, useApp } from '../../store/store';
import { answerLatex, valueLatex } from '../format';
import { Icon } from '../icons';
import { Notation } from '../Notation';
import { RichText, Tex } from '../Katex';
import { Section } from './common';
import { fmtNum } from '../../geometry-core/exact';
import type { Id } from '../../geometry-core/types';

export function ExercisePanel() {
    const doc = useApp((s) => s.doc);
    const ex = doc.exercise!;
    const item = bankById(ex.id);
    const prog = exerciseProgress(ex);
    const facts = doc.facts.filter((f) => f.source === 'problem');
    const given = facts.filter((f) => !f.text.startsWith('Suy ra'));
    const derived = facts.filter((f) => f.text.startsWith('Suy ra'));
    const todo = ex.questions.filter((q) => ex.hidden.includes(q));
    const done = prog.solved + prog.revealed === prog.total;
    const idx = BANK.findIndex((b) => b.id === ex.id);
    const next = idx >= 0 ? BANK[(idx + 1) % BANK.length] : null;
    return (
        <>
            <div className="group ex-head">
                <div className="ex-tags">
                    <span className={`lvl ${ex.level === 'VDC' ? 'vdc' : 'vd'}`}>{ex.level}</span>
                    <span>{ex.topics.map((t) => TOPICS.find((x) => x.key === t)?.label ?? t).join(' · ')}</span>
                </div>
                <h3 className="ex-title">{item?.title ?? doc.name}</h3>
                <p className="ex-statement">
                    <Notation text={doc.problem ?? ''} />
                </p>
                {given.length > 0 && (
                    <ul className="ex-given">
                        {given.map((f, i) => (
                            <li key={i}>
                                <RichText text={f.text} />
                            </li>
                        ))}
                    </ul>
                )}
                <div className="ex-progress" aria-label={`Đã giải ${prog.solved} trên ${prog.total} câu`}>
                    <div className="bp-cells">
                        {ex.questions.map((q) => {
                            const s = questionState(ex, q);
                            return <i key={q} className={s === 'solved' ? 'done' : s === 'revealed' ? 'peeked' : ''} />;
                        })}
                    </div>
                    <span>
                        Đã giải <b>{prog.solved}</b>/{prog.total}
                        {prog.revealed > 0 && <> · xem lời giải {prog.revealed}</>}
                    </span>
                </div>
            </div>

            <div className="group">
                <button className={`ex-hint-toggle ${ex.hintOpen ? 'on' : ''}`} onClick={toggleExerciseHint} aria-expanded={!!ex.hintOpen}>
                    <Icon name="lightbulb" size={17} />
                    <span>Mấu chốt của bài</span>
                    <Icon name={ex.hintOpen ? 'chevron-down' : 'chevron-right'} size={17} />
                </button>
                {ex.hintOpen && (
                    <div className="ex-hint">
                        <RichText text={ex.hint} />
                        {derived.map((f, i) => (
                            <div className="fact" key={i}>
                                <Icon className="ic" name="git-commit-horizontal" size={17} />
                                <RichText text={f.text} />
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <Section title="Câu hỏi">
                {ex.questions.map((id, i) => (
                    <QuestionCard key={id} id={id} index={i} />
                ))}
            </Section>

            {done && (
                <div className={`ex-done ${prog.solved === prog.total ? 'perfect' : ''}`}>
                    <Icon name={prog.solved === prog.total ? 'trophy' : 'circle-check'} size={20} />
                    <div>
                        <b>{prog.solved === prog.total ? 'Xuất sắc! Bạn tự giải đúng cả bài.' : `Xong bài: tự giải đúng ${prog.solved}/${prog.total} câu.`}</b>
                        <div className="muted">Xem lại hình tự dựng kèm lời giải từng bước bằng nút Trình chiếu bên dưới.</div>
                    </div>
                </div>
            )}

            <div className="group ex-actions">
                {todo.length > 0 && (
                    <button className="btn sm" onClick={() => revealAnswers(todo)}>
                        <Icon name="eye" size={15} /> Xem tất cả lời giải
                    </button>
                )}
                {done && (
                    <button className="btn sm mint" onClick={() => getApp().set({ presentOpen: true })}>
                        <Icon name="presentation" size={15} /> Trình chiếu lời giải
                    </button>
                )}
                {(prog.solved > 0 || prog.revealed > 0 || Object.keys(ex.tries).length > 0) && (
                    <button className="btn sm" onClick={restartExercise}>
                        <Icon name="rotate-ccw" size={15} /> Làm lại
                    </button>
                )}
                {next && next.id !== ex.id && (
                    <button className="btn sm primary" onClick={() => void openBankItem(next)}>
                        Bài tiếp theo <Icon name="arrow-right" size={15} />
                    </button>
                )}
            </div>
        </>
    );
}

function QuestionCard({ id, index }: { id: Id; index: number }) {
    const o = useApp((s) => s.doc.objects[id]);
    const c = useApp((s) => s.computed[id]);
    const ex = useApp((s) => s.doc.exercise!);
    const unit = useApp((s) => s.doc.settings.unitSymbol);
    const selected = useApp((s) => s.selection.includes(id));
    const [input, setInput] = useState('');
    const [verdict, setVerdict] = useState<Verdict | null>(null);
    // điện thoại: ô nhập hay nằm sát mép dưới, chấm xong thì cuộn cho thấy kết quả
    const said = useRef<HTMLParagraphElement>(null);
    useEffect(() => {
        if (verdict) said.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, [verdict]);
    if (!o || c?.k !== 'measure') return null;
    const r = c.result;
    const state = questionState(ex, id);
    const tries = ex.tries[id] ?? 0;
    const spec = { value: r.value, dim: r.dim, pure: r.pure, unit };
    const isAngle = r.dim === 0 && !r.pure;
    const preview = !isAngle && input.trim() ? parseExpr(input.replace(/^.*=/, ''), unit) : null;
    const check = () => {
        const v = submitAnswer(id, input);
        setVerdict(v);
    };
    const showSolution = () => {
        const st = getApp();
        st.select([id]);
        st.setRightTab('inspector');
    };
    return (
        <div className={`q-card ${state} ${selected ? 'on' : ''}`}>
            <div className="q-head">
                <span className="q-no">
                    <span className="sr-only">Câu </span>
                    {index + 1}
                </span>
                <span className="q-text">
                    <Notation text={o.caption ?? r.title} />
                </span>
                {state === 'solved' && (
                    <span className="badge ok">
                        <Icon name="check" size={12} /> Đã giải
                    </span>
                )}
                {state === 'revealed' && <span className="badge violet">Đã xem lời giải</span>}
            </div>
            {!r.ok ? (
                <p className="hint" style={{ color: 'var(--warn)' }}>
                    {r.reason}
                </p>
            ) : state === 'todo' ? (
                <>
                    <form
                        className="q-form"
                        onSubmit={(e) => {
                            e.preventDefault();
                            check();
                        }}
                    >
                        <input
                            className={`input ${verdict ? `v-${verdict.status}` : ''}`}
                            value={input}
                            onChange={(e) => {
                                setInput(e.target.value);
                                if (verdict) setVerdict(null);
                            }}
                            placeholder={inputHint(spec)}
                            aria-label={`Đáp số câu ${index + 1}`}
                            autoComplete="off"
                            autoCapitalize="off"
                            spellCheck={false}
                            inputMode="text"
                        />
                        <button className="btn primary" type="submit">
                            Kiểm tra
                        </button>
                    </form>
                    <div className="q-keys" aria-label="Chèn kí hiệu">
                        {(isAngle ? ['°', '√', 'π', 'tan φ = ', 'cos φ = ', '/'] : [...(r.pure ? ['√'] : ['√', unit, `${unit}²`, `${unit}³`]), '/', '(', ')']).filter(Boolean).map((k) => (
                            <button key={k} type="button" className="key" onClick={() => setInput((v) => (k.endsWith('= ') ? k + v.replace(/^.*=\s*/, '') : v + k))}>
                                {k.trim()}
                            </button>
                        ))}
                    </div>
                    {verdict ? (
                        <p className={`q-verdict v-${verdict.status}`} role="status" ref={said}>
                            <Icon name={verdict.status === 'close' ? 'circle-dot' : verdict.status === 'wrong' ? 'circle-x' : 'info'} size={14} /> {verdict.message}
                            {tries > 0 && verdict.status !== 'invalid' && verdict.status !== 'empty' && <span className="muted"> · lần thử {tries}</span>}
                        </p>
                    ) : preview ? (
                        <p className="q-preview muted">
                            Đọc được: {fmtNum(preview.value, 4)}
                            {preview.power ? `${unit}${preview.power === 2 ? '²' : preview.power === 3 ? '³' : preview.power === 1 ? '' : `^${fmtNum(preview.power, 2)}`}` : ''}
                        </p>
                    ) : null}
                    <div className="q-foot">
                        <button className="link-btn" onClick={() => revealAnswers([id])}>
                            <Icon name="eye" size={15} /> Xem lời giải
                        </button>
                    </div>
                </>
            ) : (
                <>
                    {state === 'solved' && verdict && verdict.status === 'correct' && (
                        <p className="q-verdict v-correct" role="status" ref={said}>
                            <Icon name="party-popper" size={14} /> {verdict.message}
                            {verdict.note && <span className="muted"> · {verdict.note}</span>}
                        </p>
                    )}
                    <div className="big q-answer">
                        <Tex>{answerLatex(r, unit)}</Tex>
                    </div>
                    {isAngle && r.extra && r.extra.length > 0 && (
                        <div className="extra-row">
                            {r.extra
                                .filter((x) => x.label !== '\\sin')
                                .map((x) => (
                                    <span key={x.label} className="k-inline">
                                        <Tex>{`${x.label}\\varphi = ${valueLatex(x.value, x.dim, unit, x.allowPi, x.trig)}`}</Tex>
                                    </span>
                                ))}
                        </div>
                    )}
                    <div className="q-foot">
                        <button className="link-btn" onClick={showSolution}>
                            <Icon name="list-ordered" size={15} /> Lời giải từng bước
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}
