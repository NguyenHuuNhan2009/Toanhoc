// Soạn một câu hỏi: nội dung (LaTeX + xem trước), phương án, điểm, lời giải; đáp án chuẩn và quy tắc chấm; xác nhận đáp án.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Crop, ImagePlus, Plus, Save, ShieldCheck, ShieldOff, Trash2, XCircle } from 'lucide-react';
import {
    DEFAULT_SHORT_RULE,
    QUESTION_TYPE_LABEL,
    type AdminExam,
    type AdminQuestion,
    type AnswerValue,
    type ChoiceItem,
    type PartialCreditRule,
    type QuestionOptions,
    type QuestionType,
    type ShortAnswerRule,
    type SourcePage
} from '@shared/types.ts';
import { CSRF_HEADERS, errorMessage, mediaUrl, patch, post, put, del } from '../../lib/api.ts';
import { cx, fmtDateTime } from '../../lib/format.ts';
import { MathContent } from '../../components/MathContent.tsx';
import { Alert, Modal, Toggle } from '../../components/ui.tsx';
import { useToast } from '../../components/toast.tsx';

// ---------- Ô nội dung có thanh công cụ công thức ----------
const SNIPPETS: { label: ReactNode; title: string; before: string; after?: string }[] = [
    { label: '$x$', title: 'Công thức trong dòng', before: '$', after: '$' },
    { label: '$$', title: 'Công thức riêng dòng', before: '\n$$', after: '$$\n' },
    { label: 'a/b', title: 'Phân số', before: '\\frac{', after: '}{}' },
    { label: '√', title: 'Căn bậc hai', before: '\\sqrt{', after: '}' },
    { label: 'xⁿ', title: 'Mũ', before: '^{', after: '}' },
    { label: 'xₙ', title: 'Chỉ số dưới', before: '_{', after: '}' },
    { label: '∫', title: 'Tích phân', before: '\\int_{', after: '}^{} \\, dx' },
    { label: 'lim', title: 'Giới hạn', before: '\\lim_{x \\to ', after: '}' },
    { label: '→', title: 'Vectơ', before: '\\overrightarrow{', after: '}' },
    { label: '≤', title: 'Nhỏ hơn hoặc bằng', before: '\\le ' },
    { label: '≥', title: 'Lớn hơn hoặc bằng', before: '\\ge ' },
    { label: '≠', title: 'Khác', before: '\\ne ' },
    { label: '∞', title: 'Vô cực', before: '\\infty ' },
    { label: 'π', title: 'Pi', before: '\\pi ' },
    { label: '{', title: 'Hệ phương trình', before: '\\begin{cases} ', after: ' \\\\  \\end{cases}' },
    { label: 'B', title: 'In đậm', before: '**', after: '**' },
    { label: '⊞', title: 'Bảng', before: '\n| x | 1 | 2 |\n|---|---|---|\n| y | ', after: ' |  |\n' }
];

export function ContentField({
    label,
    value,
    onChange,
    examId,
    sourcePages,
    rows = 4,
    compact
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    examId: string;
    sourcePages?: SourcePage[];
    rows?: number;
    compact?: boolean;
}) {
    const ta = useRef<HTMLTextAreaElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const [cropOpen, setCropOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const toast = useToast();
    const insert = (before: string, after = '') => {
        const el = ta.current;
        const start = el?.selectionStart ?? value.length;
        const end = el?.selectionEnd ?? value.length;
        const next = value.slice(0, start) + before + value.slice(start, end) + after + value.slice(end);
        onChange(next);
        requestAnimationFrame(() => {
            if (!el) return;
            el.focus();
            const pos = start + before.length + (end - start);
            el.setSelectionRange(pos, pos);
        });
    };
    const uploadImage = async (blob: Blob, name: string) => {
        setBusy(true);
        try {
            const fd = new FormData();
            fd.append('file', blob, name);
            fd.append('examId', examId);
            const res = await fetch('/api/admin/media', { method: 'POST', body: fd, headers: CSRF_HEADERS, credentials: 'same-origin' });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error?.message ?? 'Tải ảnh thất bại.');
            insert(`\n![Hình](media:${data.id})\n`);
        } catch (e) {
            toast(errorMessage(e), 'error');
        } finally {
            setBusy(false);
        }
    };
    return (
        <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-medium text-slate-700">{label}</label>
                {!compact && (
                    <div className="flex flex-wrap items-center gap-1">
                        <button type="button" className="btn-ghost btn-sm" onClick={() => fileRef.current?.click()} disabled={busy} title="Chèn ảnh từ máy">
                            <ImagePlus className="size-3.5" /> Ảnh
                        </button>
                        {!!sourcePages?.length && (
                            <button type="button" className="btn-ghost btn-sm" onClick={() => setCropOpen(true)} disabled={busy} title="Cắt hình từ trang gốc của file đề">
                                <Crop className="size-3.5" /> Cắt từ trang gốc
                            </button>
                        )}
                        <input
                            ref={fileRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (f) void uploadImage(f, f.name);
                            }}
                        />
                    </div>
                )}
            </div>
            <div className="overflow-hidden rounded-md border border-slate-300 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
                {!compact && (
                    <div className="flex flex-wrap gap-0.5 border-b border-slate-200 bg-slate-50 px-1.5 py-1">
                        {SNIPPETS.map((s) => (
                            <button key={s.title} type="button" title={s.title} className="min-w-7 rounded px-1.5 py-0.5 text-xs text-slate-700 hover:bg-white hover:shadow-card" onClick={() => insert(s.before, s.after)}>
                                {s.label}
                            </button>
                        ))}
                    </div>
                )}
                <textarea ref={ta} rows={rows} className="block w-full resize-y px-3 py-2 font-mono text-[13px] leading-relaxed outline-none" value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false} />
            </div>
            {value.trim() && (!compact || /[$\\|*]|!\[/.test(value)) && (
                <div className="mt-1.5 rounded-md border border-dashed border-slate-200 bg-white px-3 py-2">
                    <div className="mb-0.5 text-[11px] font-medium tracking-wide text-slate-400 uppercase">Xem trước</div>
                    <MathContent src={value} className="text-sm" />
                </div>
            )}
            {cropOpen && sourcePages && <CropModal pages={sourcePages} onClose={() => setCropOpen(false)} onCropped={(b) => (setCropOpen(false), void uploadImage(b, 'cat-tu-trang-goc.png'))} />}
        </div>
    );
}

// ---------- Cắt hình từ trang gốc ----------
function CropModal({ pages, onClose, onCropped }: { pages: SourcePage[]; onClose: () => void; onCropped: (b: Blob) => void }) {
    const [idx, setIdx] = useState(0);
    const [sel, setSel] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
    const img = useRef<HTMLImageElement>(null);
    const drag = useRef(false);
    const page = pages[idx];
    const rel = (e: React.PointerEvent) => {
        const r = img.current!.getBoundingClientRect();
        return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
    };
    const box = sel && { left: Math.min(sel.x0, sel.x1), top: Math.min(sel.y0, sel.y1), width: Math.abs(sel.x1 - sel.x0), height: Math.abs(sel.y1 - sel.y0) };
    const crop = () => {
        const el = img.current;
        if (!el || !box || box.width < 0.01 || box.height < 0.01) return;
        const c = document.createElement('canvas');
        const sx = box.left * el.naturalWidth;
        const sy = box.top * el.naturalHeight;
        c.width = Math.max(1, Math.round(box.width * el.naturalWidth));
        c.height = Math.max(1, Math.round(box.height * el.naturalHeight));
        c.getContext('2d')!.drawImage(el, sx, sy, c.width, c.height, 0, 0, c.width, c.height);
        c.toBlob((b) => b && onCropped(b), 'image/png');
    };
    return (
        <Modal
            open
            onClose={onClose}
            title="Cắt hình từ trang gốc"
            size="xl"
            footer={
                <>
                    <span className="mr-auto self-center text-xs text-slate-500">Kéo chuột (hoặc chạm và kéo) để chọn vùng hình.</span>
                    <button className="btn-secondary" onClick={onClose}>
                        Huỷ
                    </button>
                    <button className="btn-primary" onClick={crop} disabled={!box || box.width < 0.01}>
                        <Crop className="size-4" /> Cắt và chèn
                    </button>
                </>
            }
        >
            <div className="mb-3 flex flex-wrap gap-1.5">
                {pages.map((p, i) => (
                    <button key={p.mediaId} onClick={() => (setIdx(i), setSel(null))} className={cx('rounded border px-2 py-1 text-xs', i === idx ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-300 text-slate-600')}>
                        {p.uploadName.length > 24 ? p.uploadName.slice(0, 22) + '…' : p.uploadName} · tr.{p.page}
                    </button>
                ))}
            </div>
            <div className="relative mx-auto w-fit max-w-full touch-none select-none">
                <img
                    ref={img}
                    src={mediaUrl(page.mediaId)}
                    alt={`Trang ${page.page}`}
                    className="block max-h-[65vh] w-auto max-w-full border border-slate-200"
                    draggable={false}
                    onPointerDown={(e) => {
                        drag.current = true;
                        (e.target as HTMLElement).setPointerCapture(e.pointerId);
                        const p = rel(e);
                        setSel({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
                    }}
                    onPointerMove={(e) => {
                        if (!drag.current) return;
                        const p = rel(e);
                        setSel((s) => s && { ...s, x1: p.x, y1: p.y });
                    }}
                    onPointerUp={() => (drag.current = false)}
                />
                {box && (
                    <div
                        className="pointer-events-none absolute border-2 border-brand-600 bg-brand-500/15"
                        style={{ left: `${box.left * 100}%`, top: `${box.top * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }}
                    />
                )}
            </div>
        </Modal>
    );
}

// ---------- Phương án ----------
const LETTERS = 'ABCDEFGH'.split('');
const LOWER = 'abcdefgh'.split('');

function ItemsEditor({ items, keys, onChange, examId, addLabel, min = 1 }: { items: ChoiceItem[]; keys: string[]; onChange: (v: ChoiceItem[]) => void; examId: string; addLabel: string; min?: number }) {
    return (
        <div className="space-y-2">
            {items.map((it, i) => (
                <div key={i} className="flex items-start gap-2">
                    <span className="mt-2 w-6 shrink-0 text-sm font-semibold text-navy-800">{it.key}</span>
                    <div className="min-w-0 flex-1">
                        <ContentField label="" value={it.content} onChange={(v) => onChange(items.map((x, j) => (j === i ? { ...x, content: v } : x)))} examId={examId} rows={1} compact />
                    </div>
                    <button
                        type="button"
                        className="btn-ghost btn-sm mt-1"
                        disabled={items.length <= min}
                        onClick={() => onChange(items.filter((_, j) => j !== i).map((x, j) => ({ ...x, key: keys[j] })))}
                        aria-label={`Xoá ${it.key}`}
                    >
                        <Trash2 className="size-3.5" />
                    </button>
                </div>
            ))}
            {items.length < keys.length && (
                <button type="button" className="btn-ghost btn-sm" onClick={() => onChange([...items, { key: keys[items.length], content: '' }])}>
                    <Plus className="size-3.5" /> {addLabel}
                </button>
            )}
        </div>
    );
}

function OptionsEditor({ options, onChange, examId }: { options: QuestionOptions; onChange: (o: QuestionOptions) => void; examId: string }) {
    switch (options.kind) {
        case 'single_choice':
            return (
                <Field label="Các phương án">
                    <ItemsEditor items={options.choices} keys={LETTERS} onChange={(choices) => onChange({ ...options, choices })} examId={examId} addLabel="Thêm phương án" min={2} />
                </Field>
            );
        case 'true_false':
            return (
                <Field label="Các ý (mệnh đề)">
                    <ItemsEditor items={options.statements} keys={LOWER} onChange={(statements) => onChange({ ...options, statements })} examId={examId} addLabel="Thêm ý" />
                </Field>
            );
        case 'matching':
            return (
                <div className="grid gap-4 md:grid-cols-2">
                    <div>
                        <input className="input mb-2" value={options.leftTitle} onChange={(e) => onChange({ ...options, leftTitle: e.target.value })} placeholder="Tiêu đề cột trái" aria-label="Tiêu đề cột trái" />
                        <ItemsEditor items={options.left} keys={'12345678'.split('')} onChange={(left) => onChange({ ...options, left })} examId={examId} addLabel="Thêm mục" />
                    </div>
                    <div>
                        <input className="input mb-2" value={options.rightTitle} onChange={(e) => onChange({ ...options, rightTitle: e.target.value })} placeholder="Tiêu đề cột phải" aria-label="Tiêu đề cột phải" />
                        <ItemsEditor items={options.right} keys={LOWER} onChange={(right) => onChange({ ...options, right })} examId={examId} addLabel="Thêm mục" />
                    </div>
                </div>
            );
        case 'short_answer':
            return (
                <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
                    <Field label="Hướng dẫn nhập (hiện dưới ô trả lời)">
                        <input className="input" value={options.inputHint} onChange={(e) => onChange({ ...options, inputHint: e.target.value })} placeholder="Ví dụ: Làm tròn đến hàng phần mười" />
                    </Field>
                    <Field label="Số ký tự tối đa">
                        <input className="input" type="number" min={1} max={200} value={options.maxLength} onChange={(e) => onChange({ ...options, maxLength: Number(e.target.value) || 20 })} />
                    </Field>
                </div>
            );
    }
}

function defaultOptions(type: QuestionType): QuestionOptions {
    switch (type) {
        case 'single_choice':
            return { kind: 'single_choice', choices: LETTERS.slice(0, 4).map((key) => ({ key, content: '' })) };
        case 'true_false':
            return { kind: 'true_false', statements: LOWER.slice(0, 4).map((key) => ({ key, content: '' })) };
        case 'matching':
            return { kind: 'matching', leftTitle: 'Cột A', rightTitle: 'Cột B', left: ['1', '2', '3'].map((key) => ({ key, content: '' })), right: LOWER.slice(0, 4).map((key) => ({ key, content: '' })) };
        case 'short_answer':
            return { kind: 'short_answer', inputHint: '', maxLength: 20 };
    }
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
    return (
        <div>
            <div className="label">{label}</div>
            {children}
            {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
        </div>
    );
}

// ---------- Đáp án ----------
interface KeyDraft {
    correct: AnswerValue | null;
    accepted: string;
    rule: ShortAnswerRule;
    partial: PartialCreditRule;
}

function keyDraftOf(q: AdminQuestion): KeyDraft {
    return {
        correct: q.answerKey.correctAnswer,
        accepted: q.answerKey.acceptedAnswers.join('\n'),
        rule: { ...DEFAULT_SHORT_RULE, ...(q.answerKey.gradingRule.shortAnswer ?? {}) },
        partial: q.answerKey.partialCreditRule
    };
}

function AnswerKeyEditor({ q, draft, setDraft }: { q: AdminQuestion; draft: KeyDraft; setDraft: (d: KeyDraft) => void }) {
    const o = q.options;
    const c = draft.correct;
    const itemCount = o.kind === 'true_false' ? o.statements.length : o.kind === 'matching' ? o.left.length : 0;
    return (
        <div className="space-y-4">
            {o.kind === 'single_choice' && (
                <div role="radiogroup" className="flex flex-wrap gap-2">
                    {o.choices.map((ch) => {
                        const on = !!c && 'choice' in c && c.choice === ch.key;
                        return (
                            <button key={ch.key} type="button" role="radio" aria-checked={on} onClick={() => setDraft({ ...draft, correct: { choice: ch.key } })} className={cx('size-10 rounded-md border text-sm font-semibold', on ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-500')}>
                                {ch.key}
                            </button>
                        );
                    })}
                    {c && (
                        <button type="button" className="btn-ghost btn-sm" onClick={() => setDraft({ ...draft, correct: null })}>
                            Xoá đáp án
                        </button>
                    )}
                </div>
            )}
            {o.kind === 'true_false' && (
                <div className="space-y-1.5">
                    {o.statements.map((s) => {
                        const vals = c && 'values' in c ? c.values : {};
                        return (
                            <div key={s.key} className="flex items-center gap-3">
                                <span className="w-6 text-sm font-semibold text-navy-800">{s.key})</span>
                                {[true, false].map((v) => (
                                    <button
                                        key={String(v)}
                                        type="button"
                                        onClick={() => setDraft({ ...draft, correct: { values: { ...vals, [s.key]: v } } })}
                                        className={cx('h-8 w-16 rounded-md border text-sm font-medium', vals[s.key] === v ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white text-slate-600')}
                                    >
                                        {v ? 'Đúng' : 'Sai'}
                                    </button>
                                ))}
                                <MathContent src={s.content} inline className="truncate text-xs text-slate-500" />
                            </div>
                        );
                    })}
                </div>
            )}
            {o.kind === 'matching' && (
                <div className="space-y-1.5">
                    {o.left.map((l) => {
                        const pairs = c && 'pairs' in c ? c.pairs : {};
                        return (
                            <div key={l.key} className="flex items-center gap-3">
                                <span className="w-8 text-sm font-semibold text-navy-800">{l.key} →</span>
                                <select className="input w-24" value={pairs[l.key] ?? ''} onChange={(e) => setDraft({ ...draft, correct: { pairs: { ...pairs, [l.key]: e.target.value } } })}>
                                    <option value="">—</option>
                                    {o.right.map((r) => (
                                        <option key={r.key} value={r.key}>
                                            {r.key}
                                        </option>
                                    ))}
                                </select>
                                <MathContent src={l.content} inline className="truncate text-xs text-slate-500" />
                            </div>
                        );
                    })}
                </div>
            )}
            {o.kind === 'short_answer' && (
                <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Đáp án đúng">
                            <input className="input" value={c && 'text' in c ? c.text : ''} onChange={(e) => setDraft({ ...draft, correct: e.target.value.trim() ? { text: e.target.value } : null })} placeholder="Ví dụ: 2,5" />
                        </Field>
                        <Field label="Đáp án khác được chấp nhận" hint="Mỗi dòng một đáp án.">
                            <textarea className="input" rows={2} value={draft.accepted} onChange={(e) => setDraft({ ...draft, accepted: e.target.value })} />
                        </Field>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                        <Toggle checked={draft.rule.numeric} onChange={(v) => setDraft({ ...draft, rule: { ...draft.rule, numeric: v } })} label="So sánh theo giá trị số" hint="0,50 = 0.5 = 1/2" />
                        <Toggle checked={draft.rule.decimalCommaEquivalent} onChange={(v) => setDraft({ ...draft, rule: { ...draft.rule, decimalCommaEquivalent: v } })} label="Dấu phẩy = dấu chấm thập phân" />
                        <Toggle checked={draft.rule.ignoreSpaces} onChange={(v) => setDraft({ ...draft, rule: { ...draft.rule, ignoreSpaces: v } })} label="Bỏ qua khoảng trắng" />
                        <Toggle checked={draft.rule.caseSensitive} onChange={(v) => setDraft({ ...draft, rule: { ...draft.rule, caseSensitive: v } })} label="Phân biệt chữ hoa/thường" />
                    </div>
                    <Field label="Sai số cho phép (khi so sánh số)" hint="0 = phải bằng đúng.">
                        <input className="input w-32" type="number" min={0} step="any" value={draft.rule.tolerance} onChange={(e) => setDraft({ ...draft, rule: { ...draft.rule, tolerance: Math.max(0, Number(e.target.value) || 0) } })} />
                    </Field>
                </div>
            )}
            {(o.kind === 'true_false' || o.kind === 'matching') && (
                <Field label="Điểm từng phần" hint="Chỉ dùng khi đề quy định. Mặc định: đúng hết mới có điểm.">
                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            className="input w-auto"
                            value={draft.partial.mode}
                            onChange={(e) => {
                                const mode = e.target.value as PartialCreditRule['mode'];
                                setDraft({
                                    ...draft,
                                    partial: mode === 'tiers' ? { mode, tiers: Array.from({ length: itemCount + 1 }, (_, i) => (i === itemCount ? q.score ?? 0 : 0)) } : { mode }
                                });
                            }}
                        >
                            <option value="none">Đúng hết mới có điểm</option>
                            <option value="proportional">Chia đều theo số ý đúng</option>
                            <option value="tiers">Theo bảng điểm số ý đúng</option>
                        </select>
                    </div>
                    {draft.partial.mode === 'tiers' && (
                        <div className="mt-2 flex flex-wrap gap-2">
                            {draft.partial.tiers.map((t, i) => (
                                <label key={i} className="flex items-center gap-1.5 text-xs text-slate-600">
                                    {i} ý:
                                    <input
                                        className="input w-20"
                                        type="number"
                                        step="any"
                                        min={0}
                                        value={t}
                                        onChange={(e) => {
                                            const tiers = [...(draft.partial as { tiers: number[] }).tiers];
                                            tiers[i] = Number(e.target.value) || 0;
                                            setDraft({ ...draft, partial: { mode: 'tiers', tiers } });
                                        }}
                                    />
                                </label>
                            ))}
                        </div>
                    )}
                </Field>
            )}
        </div>
    );
}

// ---------- Câu hỏi ----------
interface QDraft {
    number: number;
    label: string;
    section: string;
    type: QuestionType;
    content: string;
    options: QuestionOptions;
    score: string;
    topic: string;
    explanation: string;
}
function qDraftOf(q: AdminQuestion): QDraft {
    return { number: q.number, label: q.label, section: q.section, type: q.type, content: q.content, options: q.options, score: q.score === null ? '' : String(q.score), topic: q.topic, explanation: q.explanation };
}

export function IssueList({ issues }: { issues: AdminQuestion['issues'] }) {
    if (!issues.length)
        return (
            <div className="inline-flex items-center gap-1.5 text-sm text-emerald-700">
                <CheckCircle2 className="size-4" /> Không phát hiện vấn đề.
            </div>
        );
    return (
        <ul className="space-y-1.5">
            {issues.map((i, k) => (
                <li key={k} className={cx('flex gap-2 text-sm', i.severity === 'error' ? 'text-red-700' : 'text-amber-800')}>
                    {i.severity === 'error' ? <XCircle className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
                    <span>{i.message}</span>
                </li>
            ))}
        </ul>
    );
}

export function QuestionEditor({
    exam,
    q,
    index,
    onChanged,
    onDirty,
    onMove,
    onDeleted
}: {
    exam: AdminExam;
    q: AdminQuestion;
    index: number;
    onChanged: () => Promise<void>;
    onDirty: (d: boolean) => void;
    onMove: (dir: -1 | 1) => void;
    onDeleted: () => void;
}) {
    const toast = useToast();
    const [d, setD] = useState<QDraft>(() => qDraftOf(q));
    const [k, setK] = useState<KeyDraft>(() => keyDraftOf(q));
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [confirmDel, setConfirmDel] = useState(false);
    const base = useRef({ q: JSON.stringify(qDraftOf(q)), k: JSON.stringify(keyDraftOf(q)) });

    // câu hỏi được tải lại từ máy chủ
    useEffect(() => {
        const qd = qDraftOf(q);
        const kd = keyDraftOf(q);
        base.current = { q: JSON.stringify(qd), k: JSON.stringify(kd) };
        setD(qd);
        setK(kd);
        setErr('');
    }, [q]);

    const qDirty = JSON.stringify(d) !== base.current.q;
    const kDirty = JSON.stringify(k) !== base.current.k;
    useEffect(() => onDirty(qDirty || kDirty), [qDirty, kDirty, onDirty]);

    const run = async (fn: () => Promise<unknown>, msg: string) => {
        setBusy(true);
        setErr('');
        try {
            await fn();
            toast(msg);
            await onChanged();
        } catch (e) {
            setErr(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    const saveQuestion = () =>
        run(
            () =>
                patch(`/api/admin/questions/${q.id}`, {
                    number: Number(d.number) || q.number,
                    label: d.label,
                    section: d.section,
                    type: d.type,
                    content: d.content,
                    options: d.options,
                    score: d.score.trim() === '' ? null : Number(d.score.replace(',', '.')),
                    topic: d.topic,
                    explanation: d.explanation
                }),
            d.type !== q.type ? 'Đã đổi dạng câu — hãy nhập lại đáp án.' : 'Đã lưu câu hỏi.'
        );
    const saveKey = () =>
        run(
            () =>
                put(`/api/admin/questions/${q.id}/answer-key`, {
                    correctAnswer: k.correct,
                    acceptedAnswers: k.accepted.split('\n').map((s) => s.trim()).filter(Boolean),
                    gradingRule: q.type === 'short_answer' ? { shortAnswer: k.rule } : {},
                    partialCreditRule: k.partial
                }),
            'Đã lưu đáp án. Hãy xác nhận đáp án khi đã kiểm tra.'
        );
    const verify = () => run(() => post(`/api/admin/questions/${q.id}/verify`), 'Đã xác nhận đáp án.');
    const unverify = () => run(() => del(`/api/admin/questions/${q.id}/verify`), 'Đã bỏ xác nhận.');
    const remove = () =>
        run(async () => {
            await del(`/api/admin/questions/${q.id}`);
            onDeleted();
        }, 'Đã xoá câu hỏi.');

    const verified = !!q.answerKey.verifiedAt;
    const archived = exam.status === 'archived';
    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <div className="text-lg font-semibold text-navy-900">
                        {q.label || `Câu ${q.number}`} <span className="text-sm font-normal text-slate-500">· vị trí {index + 1}/{exam.questions.length}</span>
                    </div>
                    {q.section && <div className="text-xs text-slate-500">{q.section}</div>}
                </div>
                <div className="flex flex-wrap gap-1">
                    <button className="btn-ghost btn-sm" onClick={() => onMove(-1)} disabled={index === 0 || busy} title="Chuyển lên">
                        <ArrowUp className="size-4" />
                    </button>
                    <button className="btn-ghost btn-sm" onClick={() => onMove(1)} disabled={index === exam.questions.length - 1 || busy} title="Chuyển xuống">
                        <ArrowDown className="size-4" />
                    </button>
                    <button className="btn-danger-outline btn-sm" onClick={() => setConfirmDel(true)} disabled={busy || archived}>
                        <Trash2 className="size-4" /> Xoá câu
                    </button>
                </div>
            </div>

            {archived && <Alert kind="warning">Đề đang lưu trữ. Khôi phục đề để chỉnh sửa.</Alert>}
            {err && <Alert kind="error">{err}</Alert>}

            <section className="card p-4">
                <div className="mb-2 text-sm font-semibold text-navy-900">Kiểm tra tự động</div>
                <IssueList issues={q.issues} />
            </section>

            <section className="card space-y-4 p-4">
                <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-navy-900">Nội dung câu hỏi</h3>
                    {qDirty && <span className="text-xs text-amber-700">Chưa lưu</span>}
                </div>
                <div className="grid gap-3 sm:grid-cols-4">
                    <Field label="Số câu">
                        <input className="input" type="number" min={1} value={d.number} onChange={(e) => setD({ ...d, number: Number(e.target.value) })} />
                    </Field>
                    <Field label="Nhãn hiển thị">
                        <input className="input" value={d.label} onChange={(e) => setD({ ...d, label: e.target.value })} placeholder={`Câu ${d.number}`} />
                    </Field>
                    <Field label="Điểm">
                        <input className={cx('input', d.score.trim() === '' && 'border-red-300')} inputMode="decimal" value={d.score} onChange={(e) => setD({ ...d, score: e.target.value })} placeholder="Ví dụ 0,25" />
                    </Field>
                    <Field label="Dạng câu">
                        <select
                            className="input"
                            value={d.type}
                            onChange={(e) => {
                                const type = e.target.value as QuestionType;
                                if (type !== q.type && !confirm('Đổi dạng câu sẽ xoá đáp án hiện tại của câu này. Tiếp tục?')) return;
                                setD({ ...d, type, options: type === q.type ? q.options : defaultOptions(type) });
                            }}
                        >
                            {(Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map((t) => (
                                <option key={t} value={t}>
                                    {QUESTION_TYPE_LABEL[t]}
                                </option>
                            ))}
                        </select>
                    </Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Phần">
                        <input className="input" value={d.section} onChange={(e) => setD({ ...d, section: e.target.value })} placeholder="Ví dụ: Phần I. Trắc nghiệm" />
                    </Field>
                    <Field label="Chủ đề (không bắt buộc)">
                        <input className="input" value={d.topic} onChange={(e) => setD({ ...d, topic: e.target.value })} placeholder="Ví dụ: Hàm số" />
                    </Field>
                </div>
                <ContentField label="Đề bài" value={d.content} onChange={(content) => setD({ ...d, content })} examId={exam.id} sourcePages={exam.sourcePages} rows={6} />
                <OptionsEditor options={d.options} onChange={(options) => setD({ ...d, options })} examId={exam.id} />
                <ContentField label="Lời giải (chỉ hiện sau khi nộp, nếu đề cho phép)" value={d.explanation} onChange={(explanation) => setD({ ...d, explanation })} examId={exam.id} sourcePages={exam.sourcePages} rows={3} />
                <div className="flex justify-end gap-2">
                    {qDirty && (
                        <button className="btn-ghost" onClick={() => setD(qDraftOf(q))} disabled={busy}>
                            Huỷ thay đổi
                        </button>
                    )}
                    <button className="btn-primary" onClick={saveQuestion} disabled={busy || !qDirty || archived}>
                        <Save className="size-4" /> Lưu câu hỏi
                    </button>
                </div>
            </section>

            <section className={cx('card space-y-4 p-4', verified ? 'border-emerald-300' : 'border-amber-300')}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-navy-900">Đáp án chuẩn & cách chấm</h3>
                    {verified ? (
                        <span className="badge border-emerald-200 bg-emerald-50 text-emerald-700">
                            <ShieldCheck className="size-3.5" /> Đã xác nhận bởi {q.answerKey.verifiedByName ?? '—'} · {fmtDateTime(q.answerKey.verifiedAt)}
                        </span>
                    ) : (
                        <span className="badge border-amber-200 bg-amber-50 text-amber-800">
                            <AlertTriangle className="size-3.5" /> Chưa xác nhận
                        </span>
                    )}
                </div>
                {qDirty && d.type !== q.type ? (
                    <p className="text-sm text-slate-500">Lưu câu hỏi với dạng mới trước, sau đó nhập đáp án.</p>
                ) : (
                    <AnswerKeyEditor q={q} draft={k} setDraft={setK} />
                )}
                <p className="text-xs text-slate-500">
                    Nguồn đáp án:{' '}
                    {q.answerKey.source ? { parsed: 'đọc từ bảng đáp án trong file', solution: 'đọc từ lời giải', manual: 'nhập tay', json: 'file JSON' }[q.answerKey.source] : 'chưa có'}. Sửa đáp án hoặc phương án/điểm sẽ cần xác nhận lại.
                </p>
                <div className="flex flex-wrap justify-end gap-2">
                    {kDirty && (
                        <button className="btn-ghost" onClick={() => setK(keyDraftOf(q))} disabled={busy}>
                            Huỷ thay đổi
                        </button>
                    )}
                    <button className="btn-secondary" onClick={saveKey} disabled={busy || !kDirty || archived}>
                        <Save className="size-4" /> Lưu đáp án
                    </button>
                    {verified ? (
                        <button className="btn-secondary" onClick={unverify} disabled={busy || archived}>
                            <ShieldOff className="size-4" /> Bỏ xác nhận
                        </button>
                    ) : (
                        <button className="btn-success" onClick={verify} disabled={busy || kDirty || qDirty || archived} title={kDirty || qDirty ? 'Lưu thay đổi trước khi xác nhận' : undefined}>
                            <ShieldCheck className="size-4" /> Xác nhận đáp án đúng
                        </button>
                    )}
                </div>
            </section>

            <Modal
                open={confirmDel}
                onClose={() => setConfirmDel(false)}
                title="Xoá câu hỏi"
                size="sm"
                footer={
                    <>
                        <button className="btn-secondary" onClick={() => setConfirmDel(false)}>
                            Huỷ
                        </button>
                        <button className="btn-danger" onClick={() => (setConfirmDel(false), void remove())}>
                            Xoá
                        </button>
                    </>
                }
            >
                <p className="text-sm">Xoá {q.label || `câu ${q.number}`} khỏi bản nháp? Các phiên bản đã xuất bản không bị ảnh hưởng.</p>
            </Modal>
        </div>
    );
}

export { defaultOptions };
