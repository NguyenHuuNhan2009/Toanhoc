// Gốc ứng dụng: định tuyến theo hash (#/ thư viện, #/studio, #/report), giao diện sáng/tối,
// khôi phục phiên làm việc, lớp phủ toàn cục.

import { lazy, Suspense, useEffect } from 'react';
import { getLastProject } from '../persistence/db';
import { decodeShare, shareTokenFromHash } from '../persistence/share';
import { openProject, openSharedDoc } from '../store/actions';
import { getApp, useApp, type Screen } from '../store/store';
import { CommandPalette } from './CommandPalette';
import { Home } from './Home';
import { AskDialog, ConfirmDialog, HelpDialog, Toasts } from './Overlays';

// Studio (Three.js) và báo cáo chỉ tải khi cần — trang chủ nhẹ, hiện thư viện ngay
const Studio = lazy(() => import('./studio/Studio').then((m) => ({ default: m.Studio })));
const Report = lazy(() => import('./Report').then((m) => ({ default: m.Report })));

function Loading() {
    return (
        <div className="app-loading" role="status">
            <span className="spinner" />
            Đang mở phòng dựng hình…
        </div>
    );
}

let openingShare: string | null = null;

/** mở hình từ liên kết chia sẻ (#/s/…) thành một dự án mới của người nhận */
async function openShared(token: string) {
    // tránh mở trùng khi hiệu ứng khởi động chạy hai lần (StrictMode) trong lúc đang giải mã
    if (openingShare === token) return;
    openingShare = token;
    try {
        await openSharedNow(token);
    } finally {
        openingShare = null;
    }
}

async function openSharedNow(token: string) {
    const st = getApp();
    const r = await decodeShare(token);
    if ('error' in r) {
        history.replaceState(null, '', '#/');
        st.go('home');
        st.toast(r.error, 'error');
        return;
    }
    openSharedDoc(r);
    history.replaceState(null, '', '#/studio');
    st.toast(`Đã mở hình được chia sẻ: ${r.name}`, 'ok');
}

function screenFromHash(): Screen {
    const h = location.hash.replace(/^#\/?/, '');
    if (h.startsWith('studio')) return 'studio';
    if (h.startsWith('report')) return 'report';
    return 'home';
}

export function App() {
    const screen = useApp((s) => s.screen);
    const theme = useApp((s) => s.theme);

    useEffect(() => {
        document.documentElement.classList.toggle('dark', theme === 'dark');
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0e1422' : '#fbfaf6');
    }, [theme]);

    // khởi động: mở lại dự án gần nhất nếu địa chỉ là studio/report
    useEffect(() => {
        const shared = shareTokenFromHash();
        const want = screenFromHash();
        if (shared) void openShared(shared);
        else if (want !== 'home') {
            const last = getLastProject();
            if (last)
                void openProject(last).then(() => {
                    if (!getApp().projectId) getApp().go('home');
                    else if (want === 'report') getApp().go('report');
                });
            else getApp().go('home');
        }
        const onPop = () => {
            const tok = shareTokenFromHash();
            if (tok) {
                void openShared(tok);
                return;
            }
            const s = screenFromHash();
            const st = getApp();
            if (s !== 'home' && !st.projectId && !st.doc.order.length) {
                st.go('home');
                return;
            }
            useApp.setState({ screen: s });
        };
        window.addEventListener('popstate', onPop);
        const onKey = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                const st = getApp();
                st.set({ commandOpen: !st.commandOpen });
            }
        };
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('popstate', onPop);
            window.removeEventListener('keydown', onKey);
        };
    }, []);

    useEffect(() => {
        document.title = screen === 'home' ? 'MASTER GEOMETRY 3D — Thư viện hình không gian tương tác' : `${getApp().doc.name} · MASTER GEOMETRY 3D`;
    }, [screen]);

    return (
        <>
            {screen === 'home' && <Home />}
            <Suspense fallback={<Loading />}>
                {screen === 'studio' && <Studio />}
                {screen === 'report' && <Report />}
            </Suspense>
            <CommandPalette />
            <ConfirmDialog />
            <AskDialog />
            <HelpDialog />
            <Toasts />
        </>
    );
}
