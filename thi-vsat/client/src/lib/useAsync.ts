import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from './api.ts';

/** Tải dữ liệu khi mở trang; reload() để tải lại. */
export function useAsync<T>(fn: (signal: AbortSignal) => Promise<T>, deps: unknown[]) {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [errorObj, setErrorObj] = useState<unknown>(null);
    const [loading, setLoading] = useState(true);
    const fnRef = useRef(fn);
    fnRef.current = fn;
    const ctrl = useRef<AbortController | null>(null);

    const load = useCallback(async (silent = false) => {
        ctrl.current?.abort();
        const c = new AbortController();
        ctrl.current = c;
        if (!silent) setLoading(true);
        try {
            const d = await fnRef.current(c.signal);
            if (!c.signal.aborted) {
                setData(d);
                setError(null);
                setErrorObj(null);
            }
        } catch (e) {
            if ((e as Error)?.name === 'AbortError') return;
            if (!c.signal.aborted) {
                setError(errorMessage(e));
                setErrorObj(e);
            }
        } finally {
            if (!c.signal.aborted) setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
        return () => ctrl.current?.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);

    return { data, setData, error, errorObj, loading, reload: load };
}
