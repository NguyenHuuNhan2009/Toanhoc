import { AnimatePresence, motion } from 'framer-motion';
import { Check, ExternalLink, KeyRound, Loader2, ScanSearch, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { getBlob } from '../player/adapters';
import { AcoustIdError, BUILT_IN_KEY, coverFor, lookup, type Match } from '../recognize/acoustid';
import { patchTrack, usePlayer } from '../store/player';
import { useSettings } from '../store/settings';
import { toast } from '../store/toasts';
import type { Track } from '../types';

/* Dò bài: vân tay âm thanh (tính trên máy) → AcoustID / MusicBrainz → tên bài, nghệ sĩ, album, ảnh bìa. */

type Phase = 'key' | 'fingerprint' | 'lookup' | 'results' | 'none' | 'error';

interface RecognizeStore {
    trackId: string | null;
    phase: Phase;
    matches: Match[];
    error: string;
    /** để huỷ kết quả của lần dò cũ khi người dùng đóng / dò bài khác */
    run: number;
}

const useRecognize = create<RecognizeStore>(() => ({ trackId: null, phase: 'fingerprint', matches: [], error: '', run: 0 }));

const keyOf = () => useSettings.getState().acoustidKey.trim() || BUILT_IN_KEY;

/** vân tay đã tính trong phiên (đổi khoá rồi dò lại không phải tính lại) */
const fpCache = new Map<string, { fingerprint: string; duration: number }>();

async function computeFingerprint(track: Track): Promise<{ fingerprint: string; duration: number }> {
    const hit = fpCache.get(track.id);
    if (hit) return hit;
    const blob = track.demoUrl ? await fetch(track.demoUrl).then((r) => r.blob()) : await getBlob(track.id);
    if (!blob) throw new Error('File này chưa có trên máy — hãy chọn lại file trong danh sách phát.');
    const { fingerprintBlob } = await import('../recognize/fingerprint');
    const fp = await fingerprintBlob(blob, { duration: track.duration, mp3: track.format === 'MP3' || /\.mp3$/i.test(track.fileName ?? '') });
    const res = { fingerprint: fp.fingerprint, duration: track.duration ?? fp.decoded };
    fpCache.set(track.id, res);
    return res;
}

export async function recognizeTrack(id: string) {
    const run = useRecognize.getState().run + 1;
    useRecognize.setState({ trackId: id, phase: 'fingerprint', matches: [], error: '', run });
    const alive = () => useRecognize.getState().run === run;
    const track = usePlayer.getState().tracks.find((t) => t.id === id);
    if (!track || track.kind !== 'file') {
        useRecognize.setState({ phase: 'error', error: 'Chỉ dò được bài nhạc từ file.' });
        return;
    }
    try {
        const fp = await computeFingerprint(track);
        if (!alive()) return;
        const key = keyOf();
        if (!key) {
            useRecognize.setState({ phase: 'key' });
            return;
        }
        useRecognize.setState({ phase: 'lookup' });
        const matches = await lookup(fp.fingerprint, fp.duration, key);
        if (!alive()) return;
        useRecognize.setState({ phase: matches.length ? 'results' : 'none', matches });
    } catch (err) {
        if (!alive()) return;
        if (err instanceof AcoustIdError && err.kind === 'key') {
            useRecognize.setState({ phase: 'key', error: 'Khoá này không hợp lệ — hãy kiểm tra lại.' });
            return;
        }
        console.warn('[NOVA] Dò bài:', err);
        useRecognize.setState({ phase: 'error', error: err instanceof Error ? err.message : 'Không dò được bài này' });
    }
}

function close() {
    useRecognize.setState((s) => ({ trackId: null, run: s.run + 1 }));
}

/** Nút "Dò bài" dùng trong danh sách phát / thanh phát nhạc */
export function RecognizeButton({ track, className = '' }: { track: Track; className?: string }) {
    if (track.kind !== 'file') return null;
    return (
        <button className={`icon-btn h-8 w-8 ${className}`} aria-label={`Dò tên bài, nghệ sĩ của ${track.title}`} title="Dò tên bài & nghệ sĩ" onClick={() => void recognizeTrack(track.id)}>
            <ScanSearch size={15} />
        </button>
    );
}

function MatchRow({ m, onApply }: { m: Match; onApply: (m: Match, cover?: string) => void }) {
    const [cover, setCover] = useState<string | undefined>(undefined);
    const url = coverFor(m.releaseGroupId);
    return (
        <li className="flex items-center gap-3 rounded-2xl bg-white/[0.03] p-2.5">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#031014]">
                {url && (
                    <img
                        src={url}
                        alt=""
                        className={`h-full w-full object-cover transition-opacity ${cover ? 'opacity-100' : 'opacity-0'}`}
                        onLoad={() => setCover(url)}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                    />
                )}
                {!cover && <ScanSearch size={18} className="absolute inset-0 m-auto text-[rgb(var(--a))]/40" />}
            </div>
            <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] text-white">{m.title}</div>
                <div className="truncate text-[12px] text-white/60">{m.artist || 'Không rõ nghệ sĩ'}</div>
                <div className="truncate text-[11px] text-white/35">
                    {m.album ? m.album + ' · ' : ''}khớp {Math.round(m.score * 100)}%
                </div>
            </div>
            <button className="btn-ghost shrink-0 !px-3 !py-2 text-[12.5px]" onClick={() => onApply(m, cover)}>
                <Check size={14} /> Dùng
            </button>
        </li>
    );
}

function KeyForm({ error, onSaved }: { error: string; onSaved: () => void }) {
    const saved = useSettings((s) => s.acoustidKey);
    const [value, setValue] = useState(saved);
    return (
        <form
            className="space-y-3"
            onSubmit={(e) => {
                e.preventDefault();
                const v = value.trim();
                if (!v) return;
                useSettings.getState().set({ acoustidKey: v });
                onSaved();
            }}
        >
            <p className="text-[13px] leading-relaxed text-white/75">
                Vân tay âm thanh đã sẵn sàng. Để tra tên bài, NOVA dùng cơ sở dữ liệu mở <b className="font-medium text-white">AcoustID</b> — cần một khoá ứng dụng miễn
                phí (đăng ký một lần, mất khoảng 1 phút).
            </p>
            <ol className="list-decimal space-y-1 pl-5 text-[12.5px] text-white/60">
                <li>
                    Mở{' '}
                    <a className="text-neon underline-offset-4 hover:underline" href="https://acoustid.org/new-application" target="_blank" rel="noreferrer">
                        acoustid.org/new-application <ExternalLink size={11} className="inline" />
                    </a>{' '}
                    và đăng nhập.
                </li>
                <li>Đặt tên ứng dụng bất kỳ (ví dụ: NOVA MUSIC) rồi bấm Register.</li>
                <li>Chép “API key” và dán vào ô dưới đây.</li>
            </ol>
            <label className="block">
                <span className="mb-1.5 flex items-center gap-1.5 text-[12px] text-white/60">
                    <KeyRound size={13} /> Khoá ứng dụng AcoustID
                </span>
                <input
                    className="nova-input w-full font-mono"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="ví dụ: AbCdEf1234"
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={!!error}
                />
            </label>
            {error && <p className="text-[12px] text-[rgb(var(--c))]">{error}</p>}
            <p className="text-[11.5px] text-white/35">Khoá chỉ lưu trên trình duyệt này.</p>
            <button className="btn-primary w-full" type="submit" disabled={!value.trim()}>
                Lưu khoá và dò bài
            </button>
        </form>
    );
}

export function RecognizeDialog() {
    const { trackId, phase, matches, error } = useRecognize();
    const track = usePlayer((s) => s.tracks.find((t) => t.id === trackId) ?? null);
    const hasCover = usePlayer((s) => (trackId ? !!s.runtime[trackId]?.coverUrl : false));
    useEffect(() => {
        if (!trackId) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [trackId]);

    const apply = (m: Match, cover?: string) => {
        if (!track) return;
        patchTrack(track.id, {
            title: m.title,
            artist: m.artist || track.artist,
            album: m.album ?? track.album,
            // ảnh bìa trong file luôn được ưu tiên; chỉ dùng ảnh MusicBrainz khi file không có
            ...(cover && !hasCover ? { thumb: cover } : {})
        });
        toast.success('Đã cập nhật thông tin bài hát', `${m.title} — ${m.artist}. File gốc trên máy không bị thay đổi.`);
        close();
    };

    return (
        <AnimatePresence>
            {trackId && track && (
                <motion.div className="fixed inset-0 z-[65] grid place-items-end sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <div className="absolute inset-0 bg-black/60" onClick={close} />
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Dò bài"
                        initial={{ y: 30, opacity: 0, scale: 0.98 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        exit={{ y: 20, opacity: 0, scale: 0.98 }}
                        transition={{ type: 'spring', stiffness: 340, damping: 32 }}
                        className="glass-strong nova-opaque relative flex max-h-[calc(100dvh-1rem)] w-full max-w-[500px] flex-col rounded-t-3xl p-5 sm:rounded-3xl sm:p-6"
                    >
                        <div className="mb-4 flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h2 className="font-display text-[12px] tracking-[0.28em]">DÒ BÀI</h2>
                                <p className="mt-1 truncate text-[12px] text-white/45">{track.fileName ?? track.title}</p>
                            </div>
                            <button className="icon-btn" onClick={close} aria-label="Đóng">
                                <X size={18} />
                            </button>
                        </div>

                        <div className="nova-scroll min-h-0 overflow-y-auto">
                            {(phase === 'fingerprint' || phase === 'lookup') && (
                                <div className="flex items-center gap-3 rounded-2xl bg-white/[0.03] p-4" role="status">
                                    <Loader2 size={18} className="animate-spin text-neon" />
                                    <div>
                                        <div className="text-[13.5px] text-white/90">{phase === 'fingerprint' ? 'Đang nghe bài nhạc…' : 'Đang tra cứu AcoustID…'}</div>
                                        <div className="text-[11.5px] text-white/40">
                                            {phase === 'fingerprint' ? 'Tạo vân tay âm thanh từ 2 phút đầu, ngay trên máy bạn' : 'So khớp vân tay với hàng chục triệu bản ghi'}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {phase === 'key' && <KeyForm error={error} onSaved={() => void recognizeTrack(track.id)} />}

                            {phase === 'results' && (
                                <>
                                    <p className="mb-3 text-[12.5px] text-white/55">Chọn kết quả đúng để cập nhật tên bài, nghệ sĩ và album trong NOVA:</p>
                                    <ul className="space-y-2">
                                        {matches.map((m) => (
                                            <MatchRow key={m.recordingId + m.title} m={m} onApply={apply} />
                                        ))}
                                    </ul>
                                </>
                            )}

                            {phase === 'none' && (
                                <div className="space-y-2 rounded-2xl bg-white/[0.03] p-4 text-[13px] text-white/70">
                                    <p className="text-white/90">Chưa tìm thấy bài này trong cơ sở dữ liệu.</p>
                                    <p className="text-[12px] text-white/45">
                                        AcoustID là kho dữ liệu cộng đồng: nhạc quốc tế có rất nhiều, nhạc Việt và bài mới phát hành có thể chưa có. Bản remix, bản cắt
                                        ngắn hay thu âm lại cũng có thể không khớp.
                                    </p>
                                </div>
                            )}

                            {phase === 'error' && (
                                <div className="space-y-3 rounded-2xl bg-white/[0.03] p-4">
                                    <p className="text-[13px] text-[rgb(var(--c))]">{error}</p>
                                    <button className="btn-ghost" onClick={() => void recognizeTrack(track.id)}>
                                        Thử lại
                                    </button>
                                </div>
                            )}
                        </div>

                        <p className="mt-4 text-[11px] leading-snug text-white/35">
                            Chỉ gửi vân tay âm thanh (một chuỗi mã ngắn) và thời lượng bài tới AcoustID khi bạn bấm Dò bài — file nhạc không rời khỏi máy.
                            {phase !== 'key' && keyOf() && !BUILT_IN_KEY && (
                                <>
                                    {' '}
                                    <button className="underline underline-offset-2 hover:text-white/70" onClick={() => useRecognize.setState({ phase: 'key', error: '' })}>
                                        Đổi khoá AcoustID
                                    </button>
                                </>
                            )}
                        </p>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
