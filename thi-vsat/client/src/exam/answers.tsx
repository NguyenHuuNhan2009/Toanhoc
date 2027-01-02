// Ô trả lời cho 4 dạng câu hỏi. Dùng chung cho phòng thi (chọn được), xem trước và xem lại (chỉ đọc, có tô đúng/sai).
import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { AnswerValue, MatchingOptions, PublicQuestion, ShortAnswerOptions, SingleChoiceOptions, TrueFalseOptions } from '@shared/types.ts';
import { MathContent } from '../components/MathContent.tsx';
import { cx } from '../lib/format.ts';

export interface AnswerInputProps {
    q: PublicQuestion;
    value: AnswerValue | null;
    onChange?: (v: AnswerValue | null) => void;
    /** Xem lại sau khi nộp: đáp án đúng (null nếu đề không cho xem) */
    correct?: AnswerValue | null;
    review?: boolean;
}

export function AnswerInput(p: AnswerInputProps) {
    switch (p.q.options.kind) {
        case 'single_choice':
            return <SingleChoice {...p} options={p.q.options} />;
        case 'true_false':
            return <TrueFalse {...p} options={p.q.options} />;
        case 'matching':
            return <Matching {...p} options={p.q.options} />;
        case 'short_answer':
            return <ShortAnswer {...p} options={p.q.options} />;
    }
}

function SingleChoice({ q, value, onChange, correct, review, options }: AnswerInputProps & { options: SingleChoiceOptions }) {
    const chosen = value && 'choice' in value ? value.choice : null;
    const right = correct && 'choice' in correct ? correct.choice : null;
    return (
        <div role="radiogroup" aria-label={`Phương án của ${q.label}`} className="grid gap-2.5">
            {options.choices.map((c) => {
                const selected = chosen === c.key;
                const isRight = review && right === c.key;
                const isWrong = review && selected && right !== null && right !== c.key;
                return (
                    <button
                        key={c.key}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={review || !onChange}
                        onClick={() => onChange?.({ choice: c.key })}
                        className={cx(
                            'flex w-full items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors',
                            isRight
                                ? 'border-emerald-500 bg-emerald-50'
                                : isWrong
                                  ? 'border-red-400 bg-red-50'
                                  : selected
                                    ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600'
                                    : 'border-slate-200 bg-white enabled:hover:border-brand-300 enabled:hover:bg-slate-50',
                            (review || !onChange) && 'cursor-default'
                        )}
                    >
                        <span
                            className={cx(
                                'flex size-7 shrink-0 items-center justify-center rounded-full border text-sm font-semibold',
                                isRight && selected
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : isRight
                                      ? 'border-2 border-emerald-600 bg-white text-emerald-700'
                                      : isWrong
                                        ? 'border-red-500 bg-red-500 text-white'
                                        : selected
                                          ? review
                                              ? 'border-slate-500 bg-slate-500 text-white'
                                              : 'border-brand-600 bg-brand-600 text-white'
                                          : 'border-slate-300 text-slate-600'
                            )}
                        >
                            {c.key}
                        </span>
                        <MathContent src={c.content} className="min-w-0 flex-1 pt-0.5" />
                        {isRight && <Check className="mt-1 size-4 shrink-0 text-emerald-600" aria-label="Đáp án đúng" />}
                        {isWrong && <X className="mt-1 size-4 shrink-0 text-red-600" aria-label="Lựa chọn sai" />}
                    </button>
                );
            })}
            {!review && onChange && chosen && (
                <button type="button" className="justify-self-start text-xs text-slate-500 underline-offset-2 hover:text-slate-700 hover:underline" onClick={() => onChange(null)}>
                    Bỏ chọn
                </button>
            )}
        </div>
    );
}

function TrueFalse({ value, onChange, correct, review, options }: AnswerInputProps & { options: TrueFalseOptions }) {
    const vals = value && 'values' in value ? value.values : {};
    const right = correct && 'values' in correct ? correct.values : null;
    const set = (k: string, v: boolean) => {
        if (!onChange) return;
        const next = { ...vals };
        if (next[k] === v) delete next[k];
        else next[k] = v;
        onChange(Object.keys(next).length ? { values: next } : null);
    };
    return (
        <div className="overflow-hidden rounded-lg border border-slate-200">
            <div className="grid grid-cols-[1fr_auto] items-center border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600">
                <span>Mệnh đề</span>
                <span className="grid w-[9.5rem] grid-cols-2 text-center sm:w-44">
                    <span>Đúng</span>
                    <span>Sai</span>
                </span>
            </div>
            {options.statements.map((s) => {
                const cur = vals[s.key];
                const ok = right ? right[s.key] : undefined;
                return (
                    <div key={s.key} className="grid grid-cols-[1fr_auto] items-center gap-3 border-b border-slate-100 px-3.5 py-2.5 last:border-b-0">
                        <div className="flex min-w-0 gap-2">
                            <span className="font-semibold text-navy-800">{s.key})</span>
                            <MathContent src={s.content} className="min-w-0 flex-1" />
                        </div>
                        <div role="radiogroup" aria-label={`Ý ${s.key}`} className="grid w-[9.5rem] grid-cols-2 gap-2 sm:w-44">
                            {[true, false].map((v) => {
                                const selected = cur === v;
                                const isRight = review && ok === v;
                                const isWrong = review && selected && ok !== undefined && ok !== v;
                                return (
                                    <button
                                        key={String(v)}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        aria-label={`${s.key}) ${v ? 'Đúng' : 'Sai'}`}
                                        disabled={review || !onChange}
                                        onClick={() => set(s.key, v)}
                                        className={cx(
                                            'h-9 rounded-md border text-sm font-medium transition-colors',
                                            isRight && selected
                                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                                : isRight
                                                  ? 'border-2 border-emerald-600 bg-emerald-50 text-emerald-700'
                                                  : isWrong
                                                    ? 'border-red-500 bg-red-500 text-white'
                                                    : selected
                                                      ? review
                                                          ? 'border-slate-500 bg-slate-500 text-white'
                                                          : 'border-brand-600 bg-brand-600 text-white'
                                                      : 'border-slate-300 bg-white text-slate-600 enabled:hover:border-brand-400'
                                        )}
                                    >
                                        {v ? 'Đúng' : 'Sai'}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function Matching({ value, onChange, correct, review, options }: AnswerInputProps & { options: MatchingOptions }) {
    const pairs = value && 'pairs' in value ? value.pairs : {};
    const right = correct && 'pairs' in correct ? correct.pairs : null;
    const set = (l: string, r: string) => {
        if (!onChange) return;
        const next = { ...pairs };
        if (next[l] === r) delete next[l];
        else next[l] = r;
        onChange(Object.keys(next).length ? { pairs: next } : null);
    };
    return (
        <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
                {[
                    { title: options.leftTitle || 'Cột A', items: options.left },
                    { title: options.rightTitle || 'Cột B', items: options.right }
                ].map((col) => (
                    <div key={col.title} className="rounded-lg border border-slate-200">
                        <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600">{col.title}</div>
                        <ul>
                            {col.items.map((it) => (
                                <li key={it.key} className="flex gap-2 border-b border-slate-100 px-3.5 py-2 last:border-b-0">
                                    <span className="font-semibold text-navy-800">{it.key}.</span>
                                    <MathContent src={it.content} className="min-w-0 flex-1" />
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
            <div className="rounded-lg border border-slate-200">
                <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600">Ghép mỗi mục ở {options.leftTitle || 'cột A'} với một mục ở {options.rightTitle || 'cột B'}</div>
                {options.left.map((l) => (
                    <div key={l.key} className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-3.5 py-2.5 last:border-b-0">
                        <span className="w-8 font-semibold text-navy-800">{l.key} →</span>
                        <div role="radiogroup" aria-label={`Ghép mục ${l.key}`} className="flex flex-wrap gap-2">
                            {options.right.map((r) => {
                                const selected = pairs[l.key] === r.key;
                                const isRight = review && right?.[l.key] === r.key;
                                const isWrong = review && selected && right !== null && right[l.key] !== r.key;
                                return (
                                    <button
                                        key={r.key}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        aria-label={`${l.key} ghép với ${r.key}`}
                                        disabled={review || !onChange}
                                        onClick={() => set(l.key, r.key)}
                                        className={cx(
                                            'size-9 rounded-md border text-sm font-semibold transition-colors',
                                            isRight && selected
                                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                                : isRight
                                                  ? 'border-2 border-emerald-600 bg-emerald-50 text-emerald-700'
                                                  : isWrong
                                                    ? 'border-red-500 bg-red-500 text-white'
                                                    : selected
                                                      ? review
                                                          ? 'border-slate-500 bg-slate-500 text-white'
                                                          : 'border-brand-600 bg-brand-600 text-white'
                                                      : 'border-slate-300 bg-white text-slate-600 enabled:hover:border-brand-400'
                                        )}
                                    >
                                        {r.key}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function ShortAnswer({ q, value, onChange, correct, review, options }: AnswerInputProps & { options: ShortAnswerOptions }) {
    const committed = value && 'text' in value ? value.text : '';
    const [text, setText] = useState(committed);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastSent = useRef(committed);
    // nội dung đổi từ bên ngoài (chuyển câu / khôi phục): đồng bộ lại ô nhập
    useEffect(() => {
        if (committed !== lastSent.current) {
            setText(committed);
            lastSent.current = committed;
        }
    }, [committed, q.id]);
    useEffect(() => () => {
        if (timer.current) clearTimeout(timer.current);
    }, []);
    const commit = (t: string) => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        if (t === lastSent.current) return;
        lastSent.current = t;
        onChange?.(t.trim() ? { text: t } : null);
    };
    const right = correct && 'text' in correct ? correct.text : null;
    return (
        <div className="max-w-md">
            <label htmlFor={`sa-${q.id}`} className="label">
                Đáp án của bạn
            </label>
            <input
                id={`sa-${q.id}`}
                className={cx('input h-11 text-base tabular-nums', review && 'bg-slate-50')}
                value={text}
                maxLength={options.maxLength || 50}
                autoComplete="off"
                spellCheck={false}
                inputMode="text"
                readOnly={review || !onChange}
                placeholder={review ? '(bỏ trống)' : 'Nhập đáp án'}
                onChange={(e) => {
                    const t = e.target.value;
                    setText(t);
                    if (timer.current) clearTimeout(timer.current);
                    timer.current = setTimeout(() => commit(t), 600);
                }}
                onBlur={() => commit(text)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') commit(text);
                }}
            />
            {options.inputHint && <p className="mt-1.5 text-xs text-slate-500">{options.inputHint}</p>}
            {review && right !== null && (
                <p className="mt-2 text-sm">
                    <span className="text-slate-500">Đáp án đúng: </span>
                    <span className="font-semibold text-emerald-700">{right}</span>
                </p>
            )}
        </div>
    );
}

/** Chú thích màu ở trang xem lại */
export function ReviewLegend({ showCorrect }: { showCorrect: boolean }) {
    return (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
            {showCorrect ? (
                <>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-3 rounded border border-emerald-600 bg-emerald-600" /> Bạn chọn đúng
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-3 rounded border border-red-500 bg-red-500" /> Bạn chọn sai
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-3 rounded border-2 border-emerald-600 bg-emerald-50" /> Đáp án đúng (bạn chưa chọn)
                    </span>
                </>
            ) : (
                <span className="inline-flex items-center gap-1.5">
                    <span className="size-3 rounded border border-slate-500 bg-slate-500" /> Lựa chọn của bạn
                </span>
            )}
        </div>
    );
}

export function isAnswered(v: AnswerValue | null | undefined): boolean {
    if (!v) return false;
    if ('choice' in v) return !!v.choice;
    if ('values' in v) return Object.keys(v.values).length > 0;
    if ('pairs' in v) return Object.keys(v.pairs).length > 0;
    if ('text' in v) return v.text.trim() !== '';
    return false;
}

/** Đã trả lời đủ mọi ý (Đúng/Sai, Ghép hợp) — để nhắc thí sinh câu còn thiếu ý */
export function isComplete(q: PublicQuestion, v: AnswerValue | null | undefined): boolean {
    if (!isAnswered(v)) return false;
    if (q.options.kind === 'true_false' && v && 'values' in v) return q.options.statements.every((s) => s.key in v.values);
    if (q.options.kind === 'matching' && v && 'pairs' in v) return q.options.left.every((l) => l.key in v.pairs);
    return true;
}
