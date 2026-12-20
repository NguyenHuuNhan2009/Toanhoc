import { AnimatePresence, motion } from 'framer-motion';
import { Eye } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { addLink, DropOverlay } from './components/DropOverlay';
import { EmbedDock } from './components/EmbedDock';
import { EmptyState } from './components/EmptyState';
import { PlayerBar } from './components/PlayerBar';
import { PlaylistPanel } from './components/PlaylistPanel';
import { SourcePanel, type SourceTab } from './components/SourcePanel';
import { Toasts } from './components/Toasts';
import { RecognizeDialog } from './components/Recognize';
import { RecorderUi, startRecording } from './components/Recorder';
import { CAMERA_MODES, ModeTitle, TopBar } from './components/TopBar';
import { recorder, useRecorder } from './recorder/recorder';
import { clamp } from './lib/format';
import { paletteById, rgbString } from './lib/palettes';
import { player } from './player/controller';
import { usePlayer } from './store/player';
import { useSettings } from './store/settings';
import { toast } from './store/toasts';
import { MODES } from './visualizer/engine/modes';
import { engineRef, VisualizerCanvas } from './visualizer/VisualizerCanvas';

const ease = [0.16, 1, 0.3, 1] as const;
type Panel = 'none' | 'playlist' | 'controls' | 'source';

const isTyping = (t: EventTarget | null) =>
    t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) && !(t instanceof HTMLInputElement && t.type === 'range');

/** Màn hình khởi động trong lúc biên dịch shader và dựng thế giới voxel */
function Boot({ done }: { done: boolean }) {
    return (
        <AnimatePresence>
            {!done && (
                <motion.div
                    className="fixed inset-0 z-[80] grid place-items-center bg-black"
                    exit={{ opacity: 0, transition: { duration: 1.2, ease } }}
                    aria-live="polite"
                >
                    <div className="text-center">
                        <div className="relative mx-auto h-14 w-14">
                            <span className="absolute inset-0 animate-spin rounded-full border border-transparent border-t-[rgb(var(--a))] border-r-[rgb(var(--a)/0.3)] [animation-duration:1.4s]" />
                            <span className="absolute inset-[38%] rounded-full bg-[rgb(var(--a))] shadow-[0_0_24px_rgb(var(--a))]" />
                        </div>
                        <p className="mt-6 font-display text-[12px] tracking-[0.5em] text-white/80">NOVA</p>
                        <p className="mt-2 text-[12px] text-white/40">Đang dựng thế giới voxel…</p>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

export function App() {
    const [ready, setReady] = useState(false);
    const [panel, setPanel] = useState<Panel>('none');
    const [sourceTab, setSourceTab] = useState<SourceTab>('file');
    const [uiHidden, setUiHidden] = useState(false);
    const [hint, setHint] = useState(false);
    const [fullscreen, setFullscreen] = useState(false);
    const hasTracks = usePlayer((s) => s.tracks.length > 0);
    const restoring = usePlayer((s) => s.restoring);
    const paletteId = useSettings((s) => s.paletteId);
    const fsSupported = typeof document !== 'undefined' && !!document.fullscreenEnabled;
    const hintTimer = useRef<number | undefined>(undefined);

    const toggle = (p: Panel) => setPanel((cur) => (cur === p ? 'none' : p));
    const openSource = useCallback((tab: SourceTab) => {
        setSourceTab(tab);
        setPanel('source');
    }, []);

    // khôi phục danh sách phát đã lưu
    useEffect(() => {
        player.restore();
    }, []);

    // màu nhấn của giao diện theo bảng màu đang chọn
    useEffect(() => {
        const p = paletteById(paletteId);
        const root = document.documentElement.style;
        root.setProperty('--a', rgbString(p.colors[0]));
        root.setProperty('--b', rgbString(p.colors[1]));
        root.setProperty('--c', rgbString(p.colors[2]));
    }, [paletteId]);

    // thiết bị yếu: bỏ hiệu ứng kính mờ đắt đỏ
    useEffect(() => {
        if (!ready) return;
        const stats = engineRef.current?.stats;
        if (stats?.tier === 'low') document.documentElement.dataset.perf = 'low';
        else delete document.documentElement.dataset.perf;
        if (stats?.software)
            toast.warn(
                'Trình duyệt đang vẽ 3D bằng CPU',
                'Tăng tốc phần cứng (GPU) đang tắt nên NOVA đã chuyển sang cấu hình nhẹ nhất. Bật lại trong cài đặt trình duyệt để có hình ảnh đầy đủ và mượt hơn.',
                9000
            );
    }, [ready]);

    const hideUi = useCallback((v: boolean) => {
        setUiHidden(v);
        setPanel('none');
        window.clearTimeout(hintTimer.current);
        if (v) {
            setHint(true);
            hintTimer.current = window.setTimeout(() => setHint(false), 2600);
        } else setHint(false);
    }, []);

    useEffect(() => {
        document.documentElement.dataset.ui = uiHidden ? 'hidden' : 'shown';
    }, [uiHidden]);

    // toàn màn hình
    const toggleFullscreen = useCallback(() => {
        if (!document.fullscreenEnabled) return;
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    }, []);
    useEffect(() => {
        const on = () => setFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', on);
        return () => document.removeEventListener('fullscreenchange', on);
    }, []);

    // phím tắt
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
            const s = useSettings.getState();
            const k = e.key;
            const lower = k.toLowerCase();
            if (k === ' ' || k === 'k') {
                // trong bảng / hộp thoại đang mở, Space bấm nút đang chọn; ở ngoài, Space luôn là phát / dừng (Enter vẫn bấm nút)
                if (k === ' ' && e.target instanceof HTMLElement && e.target.closest('[role=dialog]')) return;
                e.preventDefault();
                player.toggle();
            } else if (k === 'ArrowRight' || k === 'ArrowLeft') {
                if (e.target instanceof HTMLElement && e.target.getAttribute('role') === 'slider') return;
                e.preventDefault();
                const dir = k === 'ArrowRight' ? 1 : -1;
                if (e.shiftKey) (dir > 0 ? player.next() : player.prev());
                else player.seekBy(dir * 5);
            } else if (k === 'ArrowUp' || k === 'ArrowDown') {
                if (e.target instanceof HTMLInputElement) return;
                e.preventDefault();
                s.set({ volume: clamp(s.volume + (k === 'ArrowUp' ? 0.05 : -0.05), 0, 1), muted: false });
            } else if (lower === 'm') s.set({ muted: !s.muted });
            else if (lower === 'f') toggleFullscreen();
            else if (lower === 'h') hideUi(!uiHidden);
            else if (lower === 'l') toggle('playlist');
            else if (lower === 'p') toggle('controls');
            else if (lower === 's') s.set({ shuffle: !s.shuffle });
            else if (lower === 'r') s.set({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' });
            else if (lower === 'v') {
                if (useRecorder.getState().state === 'recording') recorder.stop();
                else if (useRecorder.getState().state === 'idle' && !useRecorder.getState().result) startRecording();
            } else if (lower === 'a') {
                s.set({ autoDirector: !s.autoDirector });
                toast.info(s.autoDirector ? 'Đã tắt tự đổi không gian' : 'Tự đổi không gian theo nhạc', s.autoDirector ? undefined : 'Không gian và góc máy đổi theo đoạn drop / đoạn lắng của bài. Chỉ với nhạc từ file hoặc micro.', 3000);
            } else if (lower === 'c') {
                const i = CAMERA_MODES.findIndex((c) => c.value === s.cameraMode);
                s.set({ cameraMode: CAMERA_MODES[(i + 1) % CAMERA_MODES.length].value });
            } else if (/^[1-6]$/.test(k)) s.set({ mode: MODES[Number(k) - 1].id });
            else if (k === 'Escape') {
                if (panel !== 'none') setPanel('none');
                else if (uiHidden) hideUi(false);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [panel, uiHidden, hideUi, toggleFullscreen]);

    // dán link YouTube / Spotify ở bất cứ đâu
    useEffect(() => {
        const onPaste = (e: ClipboardEvent) => {
            if (isTyping(e.target)) return;
            const text = e.clipboardData?.getData('text') ?? '';
            if (addLink(text)) {
                e.preventDefault();
                setPanel((p) => (p === 'source' ? 'none' : p));
            }
        };
        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, []);

    // nhấp đúp vào không gian 3D để ẩn / hiện giao diện
    useEffect(() => {
        const onDbl = (e: MouseEvent) => {
            if ((e.target as HTMLElement)?.classList?.contains('nova-canvas')) hideUi(!uiHidden);
        };
        window.addEventListener('dblclick', onDbl);
        return () => window.removeEventListener('dblclick', onDbl);
    }, [uiHidden, hideUi]);

    const showEmpty = ready && !hasTracks && !restoring && !uiHidden;

    return (
        <>
            <VisualizerCanvas onReady={() => setReady(true)} />
            <Boot done={ready} />

            {/* lớp tối mềm ở mép trên / dưới giúp chữ luôn đọc được trên cảnh sáng */}
            <div
                className={`pointer-events-none fixed inset-x-0 top-0 z-[5] h-32 bg-gradient-to-b from-black/60 to-transparent transition-opacity duration-700 ${uiHidden ? 'opacity-0' : ''}`}
            />
            <div
                className={`pointer-events-none fixed inset-x-0 bottom-0 z-[5] h-44 bg-gradient-to-t from-black/55 to-transparent transition-opacity duration-700 ${uiHidden ? 'opacity-0' : ''}`}
            />

            {/* lớp giao diện nổi trên không gian 3D */}
            <div className="pointer-events-none fixed inset-0 z-10 flex flex-col">
                <AnimatePresence>
                    {!uiHidden && (
                        <motion.div key="top" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.6, ease }}>
                            <TopBar
                                onAdd={() => openSource('file')}
                                onControls={() => toggle('controls')}
                                controlsOpen={panel === 'controls'}
                                onHideUi={() => hideUi(true)}
                                fullscreen={fullscreen}
                                onFullscreen={fsSupported ? toggleFullscreen : null}
                            />
                        </motion.div>
                    )}
                </AnimatePresence>

                <div className="relative grid min-h-0 flex-1 place-items-center">
                    {!uiHidden && <ModeTitle />}
                    <AnimatePresence>{showEmpty && <EmptyState key="empty" onSource={openSource} />}</AnimatePresence>
                </div>

                <div className="flex flex-col gap-3 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">
                    <EmbedDock />
                    <AnimatePresence>
                        {!uiHidden && (
                            <motion.div key="bar" exit={{ opacity: 0, y: 30, transition: { duration: 0.45, ease } }}>
                                <PlayerBar onOpenPlaylist={() => toggle('playlist')} playlistOpen={panel === 'playlist'} />
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            <PlaylistPanel open={panel === 'playlist'} onClose={() => setPanel('none')} onAdd={() => openSource('file')} />
            <ControlPanel open={panel === 'controls'} onClose={() => setPanel('none')} />
            <SourcePanel open={panel === 'source'} tab={sourceTab} onTab={setSourceTab} onClose={() => setPanel('none')} />

            {/* chế độ chỉ còn thế giới 3D */}
            <AnimatePresence>
                {uiHidden && hint && (
                    <motion.div
                        className="pointer-events-none fixed inset-x-0 top-6 z-20 flex justify-center"
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                    >
                        <span className="glass rounded-full px-4 py-2 text-[12px] text-white/70">Nhấn H, Esc hoặc nhấp đúp để hiện lại giao diện</span>
                    </motion.div>
                )}
            </AnimatePresence>
            {uiHidden && (
                <button
                    className="icon-btn fixed right-4 bottom-4 z-20 opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-60"
                    aria-label="Hiện giao diện"
                    onClick={() => hideUi(false)}
                >
                    <Eye size={18} />
                </button>
            )}

            <DropOverlay />
            <RecorderUi />
            <RecognizeDialog />
            <Toasts />
        </>
    );
}
