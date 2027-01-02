// Đồng bộ bài làm với máy chủ.
// - Mỗi thao tác tạo một thay đổi có số thứ tự (seq) tăng dần; thay đổi chưa gửi được giữ trong hàng đợi,
//   lưu tạm vào localStorage (chỉ là câu trả lời của chính thí sinh, không bao giờ có đáp án chuẩn).
// - Gửi lại khi có mạng; máy chủ bỏ qua bản cũ hơn nên gửi trùng / sai thứ tự đều an toàn.
// - Thời gian còn lại tính theo giờ máy chủ (độ lệch đồng hồ được bù), không theo đồng hồ máy thí sinh.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AnswerChange, AnswerValue, AttemptResult, AttemptState, SaveResponse } from '@shared/types.ts';
import { ApiError, api, get, post, put } from '../lib/api.ts';
import type { ShellAnswer } from './ExamShell.tsx';

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'error' | 'auth';

const key = (id: string, k: string) => `vsat:attempt:${id}:${k}`;

function readJson<T>(k: string, def: T): T {
    try {
        const v = localStorage.getItem(k);
        return v ? (JSON.parse(v) as T) : def;
    } catch {
        return def;
    }
}
function writeJson(k: string, v: unknown) {
    try {
        localStorage.setItem(k, JSON.stringify(v));
    } catch {
        /* bộ nhớ trình duyệt đầy / bị chặn: vẫn giữ trong RAM */
    }
}
export function clearAttemptStorage(id: string) {
    for (const k of ['pending', 'seq', 'submitKey']) {
        try {
            localStorage.removeItem(key(id, k));
        } catch {
            /* bỏ qua */
        }
    }
}

export function useAttemptSync(attemptId: string, handlers: { onFinished: () => void }) {
    const [attempt, setAttempt] = useState<AttemptState | null>(null);
    const [loadError, setLoadError] = useState<unknown>(null);
    const [answers, setAnswers] = useState<Record<string, ShellAnswer>>({});
    const [current, setCurrent] = useState(0);
    const [status, setStatus] = useState<SyncStatus>('idle');
    const [pendingCount, setPendingCount] = useState(0);
    const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
    const [offset, setOffset] = useState(0); // giờ máy chủ - giờ máy này

    const pending = useRef(new Map<string, AnswerChange>());
    // bản xem câu trả lời hiện tại (nguồn chính, cập nhật đồng bộ; state chỉ để vẽ lại)
    const viewOf = useRef<Record<string, ShellAnswer>>({});
    const seq = useRef(0);
    const inflight = useRef(false);
    const again = useRef(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const retryDelay = useRef(1000);
    const currentRef = useRef(0);
    const positionDirty = useRef(false);
    const finished = useRef(false);
    const handlersRef = useRef(handlers);
    handlersRef.current = handlers;

    const persist = useCallback(() => {
        writeJson(key(attemptId, 'pending'), [...pending.current.values()]);
        setPendingCount(pending.current.size);
    }, [attemptId]);

    const nextSeq = useCallback(() => {
        seq.current += 1;
        writeJson(key(attemptId, 'seq'), seq.current);
        return seq.current;
    }, [attemptId]);

    const finish = useCallback(() => {
        if (finished.current) return;
        finished.current = true;
        if (timer.current) clearTimeout(timer.current);
        handlersRef.current.onFinished();
    }, []);

    // ---------- Tải trạng thái ----------
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const t0 = Date.now();
                const st = await get<AttemptState>(`/api/attempts/${attemptId}`);
                const t1 = Date.now();
                if (cancelled) return;
                if (st.status !== 'in_progress') {
                    clearAttemptStorage(attemptId);
                    finish();
                    return;
                }
                setOffset(st.serverNow - Math.round((t0 + t1) / 2));
                const view: Record<string, ShellAnswer> = {};
                let maxSeq = 0;
                for (const [qid, a] of Object.entries(st.answers)) {
                    view[qid] = { answer: a.answer, flagged: a.flagged };
                    maxSeq = Math.max(maxSeq, a.seq);
                }
                // thay đổi còn trong hàng đợi từ lần trước (mất mạng / đóng trang): áp lại nếu mới hơn bản trên máy chủ
                const ids = new Set(st.questions.map((q) => q.id));
                const stored = readJson<AnswerChange[]>(key(attemptId, 'pending'), []);
                for (const c of stored) {
                    if (!ids.has(c.questionId) || !Number.isSafeInteger(c.seq)) continue;
                    if ((st.answers[c.questionId]?.seq ?? 0) >= c.seq) continue;
                    pending.current.set(c.questionId, c);
                    const prev = view[c.questionId] ?? { answer: null, flagged: false };
                    view[c.questionId] = { answer: c.answer === undefined ? prev.answer : c.answer, flagged: c.flagged === undefined ? prev.flagged : c.flagged };
                    maxSeq = Math.max(maxSeq, c.seq);
                }
                seq.current = Math.max(maxSeq, readJson<number>(key(attemptId, 'seq'), 0));
                persist();
                viewOf.current = view;
                setAnswers(view);
                const ci = Math.min(Math.max(0, st.currentIndex), Math.max(0, st.questions.length - 1));
                setCurrent(ci);
                currentRef.current = ci;
                setAttempt(st);
                setStatus(pending.current.size ? 'saving' : 'saved');
                if (pending.current.size) schedule(0);
            } catch (e) {
                if (!cancelled) setLoadError(e);
            }
        })();
        return () => {
            cancelled = true;
            if (timer.current) clearTimeout(timer.current);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [attemptId]);

    // ---------- Gửi hàng đợi ----------
    const flush = useCallback(async () => {
        if (finished.current) return;
        if (inflight.current) {
            again.current = true;
            return;
        }
        const changes = [...pending.current.values()];
        if (!changes.length && !positionDirty.current) return;
        inflight.current = true;
        positionDirty.current = false;
        setStatus('saving');
        try {
            const t0 = Date.now();
            const r = await put<SaveResponse>(`/api/attempts/${attemptId}/answers`, { changes, currentIndex: currentRef.current });
            const t1 = Date.now();
            setOffset(r.serverNow - Math.round((t0 + t1) / 2));
            for (const a of r.accepted) {
                const p = pending.current.get(a.questionId);
                if (p && p.seq <= a.seq) pending.current.delete(a.questionId);
            }
            persist();
            retryDelay.current = 1000;
            setLastSavedAt(Date.now());
            setStatus(pending.current.size ? 'saving' : 'saved');
            if (pending.current.size) again.current = true;
        } catch (e) {
            if (e instanceof ApiError && (e.code === 'DEADLINE_PASSED' || e.code === 'ALREADY_SUBMITTED')) {
                pending.current.clear();
                clearAttemptStorage(attemptId);
                finish();
                return;
            }
            if (e instanceof ApiError && e.status === 401) {
                setStatus('auth');
            } else if (e instanceof ApiError && e.status === 400) {
                // dữ liệu không hợp lệ (không xảy ra khi dùng giao diện bình thường): bỏ để không lặp vô hạn
                pending.current.clear();
                persist();
                setStatus('error');
            } else {
                setStatus(e instanceof ApiError && e.isNetwork ? 'offline' : 'error');
                if (changes.length) positionDirty.current = true;
                const d = retryDelay.current;
                retryDelay.current = Math.min(d * 2, 15000);
                schedule(d);
            }
        } finally {
            inflight.current = false;
        }
        if (again.current) {
            again.current = false;
            schedule(150);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [attemptId, persist, finish]);

    const flushRef = useRef(flush);
    flushRef.current = flush;
    function schedule(ms: number) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void flushRef.current(), ms);
    }

    // có mạng trở lại: gửi ngay
    useEffect(() => {
        const online = () => {
            retryDelay.current = 1000;
            schedule(0);
            void post(`/api/attempts/${attemptId}/events`, { type: 'reconnected' }).catch(() => {});
        };
        const offline = () => setStatus((s) => (s === 'saved' || s === 'idle' ? 'offline' : s));
        window.addEventListener('online', online);
        window.addEventListener('offline', offline);
        return () => {
            window.removeEventListener('online', online);
            window.removeEventListener('offline', offline);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [attemptId]);

    // ---------- Thao tác ----------
    const setAnswer = useCallback(
        (qid: string, answer: AnswerValue | null) => {
            if (finished.current) return;
            const prev = pending.current.get(qid);
            pending.current.set(qid, { questionId: qid, answer, flagged: prev?.flagged, seq: nextSeq() });
            persist();
            viewOf.current = { ...viewOf.current, [qid]: { answer, flagged: viewOf.current[qid]?.flagged ?? false } };
            setAnswers(viewOf.current);
            setStatus('saving');
            schedule(250);
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [nextSeq, persist]
    );

    const toggleFlag = useCallback(
        (qid: string) => {
            if (finished.current) return;
            const cur = viewOf.current[qid];
            const flagged = !(cur?.flagged ?? false);
            const prev = pending.current.get(qid);
            pending.current.set(qid, { questionId: qid, answer: prev?.answer, flagged, seq: nextSeq() });
            persist();
            viewOf.current = { ...viewOf.current, [qid]: { answer: cur?.answer ?? null, flagged } };
            setAnswers(viewOf.current);
            setStatus('saving');
            schedule(250);
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [nextSeq, persist]
    );

    const navigate = useCallback((i: number) => {
        setCurrent(i);
        currentRef.current = i;
        positionDirty.current = true;
        if (!pending.current.size && !inflight.current) schedule(1500);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ---------- Nộp bài ----------
    const submit = useCallback(
        async (reason: 'manual' | 'timeout'): Promise<AttemptResult> => {
            let k = readJson<string | null>(key(attemptId, 'submitKey'), null);
            if (!k) {
                k = crypto.randomUUID();
                writeJson(key(attemptId, 'submitKey'), k);
            }
            if (timer.current) clearTimeout(timer.current);
            const changes = [...pending.current.values()];
            const r = await api<AttemptResult>('POST', `/api/attempts/${attemptId}/submit`, { changes, reason }, { headers: { 'idempotency-key': k } });
            pending.current.clear();
            clearAttemptStorage(attemptId);
            finished.current = true;
            setPendingCount(0);
            return r;
        },
        [attemptId]
    );

    const serverNow = useCallback(() => Date.now() + offset, [offset]);

    return {
        attempt,
        loadError,
        answers,
        current,
        status,
        pendingCount,
        lastSavedAt,
        serverNow,
        setAnswer,
        toggleFlag,
        navigate,
        submit,
        flushNow: () => schedule(0),
        hasUnsynced: () => pending.current.size > 0 || inflight.current
    };
}
