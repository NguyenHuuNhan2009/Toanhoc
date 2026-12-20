import { AnimatePresence, motion } from 'framer-motion';
import { Download, RotateCcw, Share2, Square, Video, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatTime } from '../lib/format';
import { ASPECTS, recorder, recorderSupported, recordFormat, useRecorder } from '../recorder/recorder';
import { usePlayer } from '../store/player';
import { useSettings, type RecAspect } from '../store/settings';
import { toast } from '../store/toasts';
import { Segmented, Toggle, Tooltip } from './ui';

const LENGTHS = [
    { value: '15', label: '15 giây' },
    { value: '30', label: '30 giây' },
    { value: '60', label: '60 giây' },
    { value: '0', label: 'Tự dừng' }
];

/** Tiếng trong video: nhạc từ file thì có, nguồn nhúng thì không (nói rõ trước khi quay) */
function useAudioNote() {
    const kind = usePlayer((s) => s.tracks.find((t) => t.id === s.currentId)?.kind);
    if (kind === 'file') return { ok: true, text: 'Có tiếng nhạc đang phát (đã qua EQ). Không bao giờ ghi micro.' };
    if (kind === 'youtube' || kind === 'spotify')
        return { ok: false, text: `${kind === 'youtube' ? 'YouTube' : 'Spotify'} không cho ghi âm thanh từ khung nhúng: video chỉ có hình. Dùng nhạc từ file để có tiếng.` };
    return { ok: false, text: 'Chưa có bài nhạc từ file: video chỉ có hình.' };
}

export function startRecording() {
    const s = useSettings.getState();
    void recorder.start({ aspect: s.recAspect, length: s.recLength, overlay: s.recOverlay });
}

/** Nút quay video trên thanh trên cùng + bảng chọn khung hình / độ dài */
export function RecordMenu() {
    const [open, setOpen] = useState(false);
    const state = useRecorder((s) => s.state);
    const aspect = useSettings((s) => s.recAspect);
    const length = useSettings((s) => s.recLength);
    const overlay = useSettings((s) => s.recOverlay);
    const set = useSettings((s) => s.set);
    const note = useAudioNote();
    const ref = useRef<HTMLDivElement>(null);
    const supported = recorderSupported();
    const fmt = open ? recordFormat() : null;
    useEffect(() => {
        if (!open) return;
        const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
        window.addEventListener('pointerdown', close);
        return () => window.removeEventListener('pointerdown', close);
    }, [open]);
    const recording = state !== 'idle';
    return (
        <div ref={ref} className="relative">
            <Tooltip text={recording ? 'Dừng quay (V)' : 'Quay video (V)'}>
                <button
                    className={`icon-btn ${open || recording ? 'is-on' : ''}`}
                    aria-label={recording ? 'Dừng quay video' : 'Quay video để chia sẻ'}
                    aria-expanded={open}
                    onClick={() => (recording ? recorder.stop() : setOpen(!open))}
                >
                    {recording ? <Square size={15} className="fill-current text-[#ff4d6d]" /> : <Video size={18} />}
                </button>
            </Tooltip>
            <AnimatePresence>
                {open && !recording && (
                    <motion.div
                        role="dialog"
                        aria-label="Quay video"
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ duration: 0.18 }}
                        className="glass-strong nova-opaque fixed inset-x-3 top-[4.5rem] z-[72] rounded-2xl p-4 sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-[340px]"
                    >
                        <div className="mb-3 flex items-baseline justify-between">
                            <h2 className="font-display text-[11px] tracking-[0.28em] text-white/80">QUAY VIDEO</h2>
                            <span className="text-[11px] text-white/35">{fmt ? fmt.ext.toUpperCase() : ''}</span>
                        </div>
                        {!supported ? (
                            <p className="text-[12.5px] text-white/60">Trình duyệt này chưa hỗ trợ quay video. Hãy dùng Chrome, Edge, Firefox hoặc Safari bản mới.</p>
                        ) : (
                            <div className="space-y-3.5">
                                <div>
                                    <div className="mb-1.5 text-[12px] text-white/60">Khung hình</div>
                                    <Segmented<RecAspect>
                                        label="Khung hình video"
                                        value={aspect}
                                        options={(Object.keys(ASPECTS) as RecAspect[]).map((a) => ({ value: a, label: ASPECTS[a].label }))}
                                        onChange={(v) => set({ recAspect: v })}
                                    />
                                    <p className="mt-1 text-[11.5px] text-white/40">{ASPECTS[aspect].hint}</p>
                                </div>
                                <div>
                                    <div className="mb-1.5 text-[12px] text-white/60">Độ dài</div>
                                    <Segmented
                                        label="Độ dài video"
                                        value={String(length)}
                                        options={LENGTHS}
                                        onChange={(v) => set({ recLength: Number(v) })}
                                    />
                                </div>
                                <Toggle label="Hiện tên bài & NOVA trên video" checked={overlay} onChange={(v) => set({ recOverlay: v })} />
                                <p className={`text-[11.5px] leading-snug ${note.ok ? 'text-white/45' : 'text-[rgb(var(--c))]/80'}`}>{note.text}</p>
                                <button
                                    className="btn-primary w-full"
                                    onClick={() => {
                                        setOpen(false);
                                        startRecording();
                                    }}
                                >
                                    <span className="h-2.5 w-2.5 rounded-full bg-[#ff2d55]" />
                                    Bắt đầu quay
                                </button>
                                <p className="text-[11px] leading-snug text-white/35">Video được tạo ngay trên máy bạn, không tải lên đâu cả. Giao diện không lọt vào video.</p>
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

/** Nhãn REC + thời gian trong lúc quay */
function RecordingPill() {
    const state = useRecorder((s) => s.state);
    const elapsed = useRecorder((s) => s.elapsed);
    const limit = useRecorder((s) => s.limit);
    const w = useRecorder((s) => s.width);
    const h = useRecorder((s) => s.height);
    return (
        <AnimatePresence>
            {state !== 'idle' && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="fixed top-[calc(env(safe-area-inset-top)+6.5rem)] left-1/2 z-[60] -translate-x-1/2 lg:top-[4.6rem]"
                >
                    <div className="glass-strong flex items-center gap-3 rounded-full py-1.5 pr-1.5 pl-4" role="status" aria-live="polite">
                        <span className="relative flex h-2.5 w-2.5">
                            <span className="absolute inset-0 animate-ping rounded-full bg-[#ff2d55]/70" />
                            <span className="relative h-2.5 w-2.5 rounded-full bg-[#ff2d55]" />
                        </span>
                        <span className="font-display text-[10px] tracking-[0.25em] text-white/85">{state === 'saving' ? 'ĐANG LƯU' : 'REC'}</span>
                        <span className="font-mono text-[12px] tabular-nums text-white">
                            {formatTime(elapsed)}
                            {limit > 0 && <span className="text-white/40"> / {formatTime(limit)}</span>}
                        </span>
                        <span className="hidden text-[11px] text-white/35 sm:inline">
                            {w}×{h}
                        </span>
                        <button
                            className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12px] text-white transition-colors hover:bg-white/20 disabled:opacity-40"
                            onClick={() => recorder.stop()}
                            disabled={state !== 'recording'}
                        >
                            <Square size={11} className="fill-current" /> Dừng
                        </button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

/** Xem lại, tải xuống hoặc chia sẻ video vừa quay */
function RecordResult() {
    const result = useRecorder((s) => s.result);
    const [canShare, setCanShare] = useState(false);
    useEffect(() => {
        if (!result) return;
        try {
            const file = new File([result.blob], result.name, { type: result.mime });
            setCanShare(!!navigator.canShare?.({ files: [file] }));
        } catch {
            setCanShare(false);
        }
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && recorder.discard();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [result]);

    const share = async () => {
        if (!result) return;
        try {
            const file = new File([result.blob], result.name, { type: result.mime });
            await navigator.share({ files: [file], title: 'NOVA MUSIC' });
        } catch (err) {
            if ((err as DOMException)?.name !== 'AbortError') toast.error('Không chia sẻ được', 'Hãy tải video xuống rồi đăng từ thư viện ảnh.');
        }
    };

    return (
        <AnimatePresence>
            {result && (
                <motion.div className="fixed inset-0 z-[70] grid place-items-center p-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <div className="absolute inset-0 bg-black/70" onClick={() => recorder.discard()} />
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Video vừa quay"
                        initial={{ y: 24, opacity: 0, scale: 0.98 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        exit={{ y: 16, opacity: 0, scale: 0.98 }}
                        transition={{ type: 'spring', stiffness: 340, damping: 32 }}
                        className="glass-strong nova-opaque relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[560px] flex-col rounded-3xl p-4 sm:p-5"
                    >
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="font-display text-[12px] tracking-[0.28em]">VIDEO ĐÃ SẴN SÀNG</h2>
                            <button className="icon-btn" onClick={() => recorder.discard()} aria-label="Đóng">
                                <X size={18} />
                            </button>
                        </div>
                        <video
                            src={result.url}
                            controls
                            playsInline
                            autoPlay
                            muted
                            loop
                            className="min-h-0 w-full flex-1 rounded-2xl bg-black object-contain"
                            style={{ aspectRatio: `${result.width} / ${result.height}`, maxHeight: '60dvh' }}
                        />
                        <p className="mt-3 text-[12px] text-white/50">
                            {result.ext.toUpperCase()} · {result.width}×{result.height} · {formatTime(result.seconds)} · {(result.blob.size / 1048576).toFixed(1).replace('.', ',')} MB ·{' '}
                            {result.audio ? 'có tiếng nhạc' : 'chỉ có hình'}
                        </p>
                        {result.ext === 'webm' && (
                            <p className="mt-1 text-[11.5px] text-white/40">
                                Trình duyệt này chỉ ghi được WebM. Một số ứng dụng (TikTok, Zalo) có thể chưa nhận định dạng này — Chrome/Edge bản mới hoặc Safari sẽ cho file MP4.
                            </p>
                        )}
                        <div className="mt-4 flex flex-wrap gap-2">
                            <a className="btn-primary flex-1" href={result.url} download={result.name}>
                                <Download size={16} /> Tải xuống
                            </a>
                            {canShare && (
                                <button className="btn-ghost flex-1" onClick={share}>
                                    <Share2 size={16} /> Chia sẻ
                                </button>
                            )}
                            <button
                                className="btn-ghost"
                                onClick={() => {
                                    recorder.discard();
                                    startRecording();
                                }}
                            >
                                <RotateCcw size={15} /> Quay lại
                            </button>
                        </div>
                        {canShare && <p className="mt-2 text-[11px] text-white/35">Trên điện thoại: bấm Chia sẻ để gửi thẳng vào TikTok, Zalo, Facebook…</p>}
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

export function RecorderUi() {
    return (
        <>
            <RecordingPill />
            <RecordResult />
        </>
    );
}
