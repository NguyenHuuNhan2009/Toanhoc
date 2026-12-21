// Hộp thoại nặng (đọc đề, Smart Builder — kéo theo KaTeX) chỉ tải khi mở, để màn hình thư viện hiện nhanh trên mạng yếu.
// Khi trang đầu đã rảnh, các phần này (và phòng dựng) được tải trước ở nền để lúc bấm mở không phải chờ.

import { lazy, Suspense, type ComponentProps } from 'react';
import type { BuilderDialog as BuilderDialogT } from './BuilderDialog';
import type { ProblemDialog as ProblemDialogT } from './ProblemDialog';

const loadProblem = () => import('./ProblemDialog');
const loadBuilder = () => import('./BuilderDialog');
const loadStudio = () => import('./studio/Studio');

const ProblemDialogL = lazy(() => loadProblem().then((m) => ({ default: m.ProblemDialog })));
const BuilderDialogL = lazy(() => loadBuilder().then((m) => ({ default: m.BuilderDialog })));

function Veil() {
    return (
        <div className="modal-back" aria-busy="true" aria-label="Đang tải">
            <span className="spinner" />
        </div>
    );
}

export function ProblemDialog(props: ComponentProps<typeof ProblemDialogT>) {
    return (
        <Suspense fallback={<Veil />}>
            <ProblemDialogL {...props} />
        </Suspense>
    );
}

export function BuilderDialog(props: ComponentProps<typeof BuilderDialogT>) {
    return (
        <Suspense fallback={<Veil />}>
            <BuilderDialogL {...props} />
        </Suspense>
    );
}

let prefetched = false;
/** tải trước phòng dựng và các hộp thoại khi trình duyệt rảnh (bỏ qua nếu người dùng bật tiết kiệm dữ liệu) */
export function prefetchWhenIdle() {
    if (prefetched) return;
    prefetched = true;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const run = () => {
        void loadStudio().catch(() => undefined);
        void loadProblem().catch(() => undefined);
        void loadBuilder().catch(() => undefined);
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    // đợi thư viện vẽ xong rồi mới tải nền
    setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(run, { timeout: 4000 }) : run()), 1200);
}
