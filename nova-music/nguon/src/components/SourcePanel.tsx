import { AnimatePresence, motion } from 'framer-motion';
import { FolderOpen, Mic, Music2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ACCEPT } from '../lib/fileCheck';
import { player } from '../player/controller';
import { usePlayer } from '../store/player';
import { SpotifyIcon, YouTubeIcon } from './BrandIcons';

export type SourceTab = 'file' | 'youtube' | 'spotify';

function LinkForm({ kind, onDone }: { kind: 'youtube' | 'spotify'; onDone: () => void }) {
    const [value, setValue] = useState('');
    const [error, setError] = useState<string | null>(null);
    const input = useRef<HTMLInputElement>(null);
    useEffect(() => input.current?.focus(), [kind]);
    const submit = (play: boolean) => {
        const r = kind === 'youtube' ? player.addYouTube(value, play) : player.addSpotify(value, play);
        if (!r.ok) {
            setError(r.error ?? 'Link không hợp lệ.');
            input.current?.focus();
            return;
        }
        setValue('');
        setError(null);
        onDone();
    };
    const onSubmit = (e: FormEvent) => {
        e.preventDefault();
        submit(true);
    };
    const yt = kind === 'youtube';
    return (
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
            <label className="block text-[12.5px] text-white/60" htmlFor={`link-${kind}`}>
                {yt ? 'Link video hoặc danh sách phát YouTube' : 'Link bài hát, album hoặc playlist Spotify'}
            </label>
            <input
                id={`link-${kind}`}
                ref={input}
                className="nova-input"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder={yt ? 'https://youtu.be/… hoặc youtube.com/watch?v=…' : 'https://open.spotify.com/track/…'}
                value={value}
                aria-invalid={!!error}
                aria-describedby={error ? `err-${kind}` : undefined}
                onChange={(e) => {
                    setValue(e.target.value);
                    setError(null);
                }}
            />
            {error && (
                <p id={`err-${kind}`} role="alert" className="text-[12.5px] text-[rgb(var(--c))]">
                    {error}
                </p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
                <button type="submit" className="btn-primary" disabled={!value.trim()}>
                    Thêm &amp; phát
                </button>
                <button type="button" className="btn-ghost" disabled={!value.trim()} onClick={() => submit(false)}>
                    Chỉ thêm vào danh sách
                </button>
            </div>
            <p className="text-[11.5px] leading-relaxed text-white/38">
                {yt
                    ? 'Phát bằng trình phát nhúng chính thức của YouTube (chế độ bảo mật nâng cao). Ứng dụng không tải xuống hay tách âm thanh. Trình duyệt không cho đọc âm thanh trong khung nhúng, nên thế giới 3D chỉ phản ứng khi bạn bật micro.'
                    : 'Phát bằng Spotify Embed chính thức. Chưa đăng nhập Spotify trên trình duyệt này thì Spotify chỉ phát đoạn xem trước 30 giây. Âm lượng điều chỉnh trong Spotify hoặc trên thiết bị. Thế giới 3D chỉ phản ứng khi bạn bật micro.'}
            </p>
        </form>
    );
}

export function SourcePanel({ open, tab, onTab, onClose }: { open: boolean; tab: SourceTab; onTab: (t: SourceTab) => void; onClose: () => void }) {
    const fileInput = useRef<HTMLInputElement>(null);
    const folderInput = useRef<HTMLInputElement>(null);
    const micOn = usePlayer((s) => s.micOn);
    const importing = usePlayer((s) => s.importing);
    const [over, setOver] = useState(false);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    const addFiles = (list: FileList | null) => {
        if (!list?.length) return;
        void player.addFiles(list);
        onClose();
    };

    const tabs: { id: SourceTab; label: string; icon: React.ReactNode }[] = [
        { id: 'file', label: 'File nhạc', icon: <Upload size={15} /> },
        { id: 'youtube', label: 'YouTube', icon: <YouTubeIcon size={16} /> },
        { id: 'spotify', label: 'Spotify', icon: <SpotifyIcon size={15} /> }
    ];

    return (
        <AnimatePresence>
            {open && (
                <motion.div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <div className="absolute inset-0 bg-black/55" onClick={onClose} />
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Thêm nhạc"
                        initial={{ y: 30, opacity: 0, scale: 0.98 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        exit={{ y: 20, opacity: 0, scale: 0.98 }}
                        transition={{ type: 'spring', stiffness: 340, damping: 32 }}
                        className="glass-strong nova-opaque relative w-full max-w-[540px] rounded-t-3xl p-5 sm:rounded-3xl sm:p-6"
                    >
                        <div className="mb-5 flex items-center justify-between">
                            <h2 className="font-display text-[13px] tracking-[0.28em]">THÊM NHẠC</h2>
                            <button className="icon-btn" onClick={onClose} aria-label="Đóng">
                                <X size={18} />
                            </button>
                        </div>

                        <div role="tablist" className="mb-5 grid grid-cols-3 gap-1 rounded-2xl bg-black/35 p-1">
                            {tabs.map((t) => (
                                <button
                                    key={t.id}
                                    role="tab"
                                    aria-selected={tab === t.id}
                                    onClick={() => onTab(t.id)}
                                    className={`focus-ring flex items-center justify-center gap-2 rounded-xl py-2.5 text-[12.5px] transition-colors ${
                                        tab === t.id ? 'bg-[rgb(var(--a)/0.14)] text-white shadow-[inset_0_0_0_1px_rgb(var(--a)/0.3)]' : 'text-white/55 hover:text-white'
                                    }`}
                                >
                                    {t.icon}
                                    {t.label}
                                </button>
                            ))}
                        </div>

                        {tab === 'file' && (
                            <div role="tabpanel">
                                <input ref={fileInput} type="file" accept={ACCEPT} multiple hidden onChange={(e) => addFiles(e.target.files)} />
                                <input
                                    ref={folderInput}
                                    type="file"
                                    multiple
                                    hidden
                                    {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
                                    onChange={(e) => addFiles(e.target.files)}
                                />
                                <button
                                    type="button"
                                    onClick={() => fileInput.current?.click()}
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setOver(true);
                                    }}
                                    onDragLeave={() => setOver(false)}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setOver(false);
                                        addFiles(e.dataTransfer.files);
                                    }}
                                    className={`focus-ring flex w-full flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-9 text-center transition-colors ${
                                        over ? 'border-[rgb(var(--a)/0.8)] bg-[rgb(var(--a)/0.08)]' : 'border-white/15 hover:border-[rgb(var(--a)/0.5)]'
                                    }`}
                                >
                                    <Upload size={26} className="text-neon" />
                                    <span className="mt-3 text-[14px] text-white">Kéo thả file vào đây hoặc bấm để chọn</span>
                                    <span className="mt-1.5 text-[12px] text-white/40">MP3 · WAV · OGG · FLAC · M4A — chọn nhiều file cùng lúc</span>
                                </button>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    <button className="btn-ghost" onClick={() => folderInput.current?.click()}>
                                        <FolderOpen size={15} /> Chọn cả thư mục
                                    </button>
                                    <button
                                        className="btn-ghost"
                                        onClick={() => {
                                            void player.addDemo();
                                            onClose();
                                        }}
                                    >
                                        <Music2 size={15} /> Nghe bản nhạc thử
                                    </button>
                                </div>
                                {importing && (
                                    <p className="mt-3 text-[12px] text-white/50">
                                        Đang đọc thông tin {importing.done}/{importing.total}…
                                    </p>
                                )}
                                <p className="mt-4 text-[11.5px] leading-relaxed text-white/38">
                                    Nhạc phát và được phân tích ngay trên trình duyệt (Web Audio API), không tải lên máy chủ. Tên bài, nghệ sĩ và ảnh bìa đọc từ thẻ ID3 / Vorbis
                                    nếu file có. Danh sách được ghi nhớ trên máy này.
                                </p>
                            </div>
                        )}
                        {tab !== 'file' && (
                            <div role="tabpanel">
                                <LinkForm kind={tab} onDone={onClose} />
                            </div>
                        )}

                        <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/8 pt-4 text-[12px] text-white/50">
                            <span>Nghe nhạc từ loa ngoài, ứng dụng khác…?</span>
                            <button className={`btn-ghost !py-1.5 ${micOn ? '!border-[rgb(var(--a)/0.5)] text-neon' : ''}`} onClick={() => player.toggleMic()}>
                                <Mic size={14} /> {micOn ? 'Tắt micro' : 'Dùng micro'}
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
