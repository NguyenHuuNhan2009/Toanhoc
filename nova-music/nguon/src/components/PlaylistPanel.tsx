import { Reorder, useDragControls } from 'framer-motion';
import { FileWarning, GripVertical, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { ACCEPT } from '../lib/fileCheck';
import { formatTime, formatTotal } from '../lib/format';
import { player } from '../player/controller';
import { usePlayer } from '../store/player';
import type { Track } from '../types';
import { SourceIcon, sourceLabel } from './BrandIcons';
import { Cover } from './Cover';
import { RecognizeButton } from './Recognize';
import { Drawer } from './ui';

function NowBars({ paused }: { paused: boolean }) {
    return (
        <span className={`flex h-3.5 items-end gap-[2px] ${paused ? 'paused' : ''}`} aria-hidden="true">
            {[0, 1, 2].map((i) => (
                <span key={i} className="eq-bar h-full w-[3px] rounded-sm bg-[rgb(var(--a))]" style={{ animationDelay: `${i * 0.18}s` }} />
            ))}
        </span>
    );
}

function Row({ track, index, draggable, onRelink }: { track: Track; index: number; draggable: boolean; onRelink: () => void }) {
    const current = usePlayer((s) => s.currentId === track.id);
    const status = usePlayer((s) => s.status);
    const rt = usePlayer((s) => s.runtime[track.id]);
    const controls = useDragControls();
    const missing = rt?.available === false;
    const broken = rt?.broken;

    const body = (
        <div
            className={`group flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors ${
                current ? 'bg-[rgb(var(--a)/0.09)] shadow-[inset_0_0_0_1px_rgb(var(--a)/0.25)]' : 'hover:bg-white/[0.04]'
            }`}
        >
            {draggable && (
                <button
                    className="cursor-grab touch-none text-white/20 hover:text-white/60 active:cursor-grabbing"
                    aria-label="Kéo để sắp xếp"
                    onPointerDown={(e) => controls.start(e)}
                >
                    <GripVertical size={15} />
                </button>
            )}
            <button
                className="focus-ring flex min-w-0 flex-1 items-center gap-3 text-left"
                onClick={() => (missing ? onRelink() : player.playTrack(track.id))}
                title={missing ? 'Chọn lại file này để phát' : 'Phát'}
            >
                <div className="relative">
                    <Cover track={track} size={42} className={missing ? 'opacity-40' : ''} />
                    {current && (
                        <span className="absolute inset-0 grid place-items-center rounded-xl bg-black/45">
                            <NowBars paused={status !== 'playing'} />
                        </span>
                    )}
                </div>
                <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[13.5px] ${current ? 'text-neon' : 'text-white/90'}`}>{track.title}</span>
                    <span className="flex items-center gap-1.5 truncate text-[11.5px] text-white/40">
                        <span className="shrink-0" title={sourceLabel(track.kind, track.format, !!track.demoUrl)}>
                            <SourceIcon kind={track.kind} demo={!!track.demoUrl} size={11} />
                        </span>
                        {missing ? (
                            <span className="text-[rgb(var(--c))]">Cần chọn lại file</span>
                        ) : broken ? (
                            <span className="truncate text-[rgb(var(--c))]" title={broken}>
                                {broken}
                            </span>
                        ) : (
                            <span className="truncate">{track.artist}</span>
                        )}
                    </span>
                </span>
            </button>
            <span className="text-[11px] tabular-nums text-white/35">{formatTime(track.duration)}</span>
            {missing ? (
                <button className="icon-btn h-8 w-8" aria-label="Chọn lại file" onClick={onRelink}>
                    <FileWarning size={15} />
                </button>
            ) : (
                <RecognizeButton track={track} className="opacity-60 group-hover:opacity-100 focus-visible:opacity-100 sm:opacity-0" />
            )}
            <button
                className="icon-btn h-8 w-8 opacity-60 group-hover:opacity-100 sm:opacity-0"
                aria-label={`Xoá ${track.title} khỏi danh sách`}
                onClick={() => player.remove(track.id)}
            >
                <X size={15} />
            </button>
            <span className="sr-only">{index + 1}</span>
        </div>
    );

    if (!draggable) return body;
    return (
        <Reorder.Item value={track.id} dragListener={false} dragControls={controls} as="li" className="list-none">
            {body}
        </Reorder.Item>
    );
}

export function PlaylistPanel({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: () => void }) {
    const tracks = usePlayer((s) => s.tracks);
    const restoring = usePlayer((s) => s.restoring);
    const importing = usePlayer((s) => s.importing);
    const [query, setQuery] = useState('');
    const [confirmClear, setConfirmClear] = useState(false);
    const relinkInput = useRef<HTMLInputElement>(null);
    const total = useMemo(() => tracks.reduce((a, t) => a + (t.duration ?? 0), 0), [tracks]);
    const q = query.trim().toLowerCase();
    const shown = q ? tracks.filter((t) => (t.title + ' ' + t.artist + ' ' + (t.album ?? '')).toLowerCase().includes(q)) : tracks;

    return (
        <Drawer
            open={open}
            side="right"
            title="DANH SÁCH PHÁT"
            subtitle={tracks.length ? `${tracks.length} mục · ${formatTotal(total)}` : 'Chưa có bài nào'}
            onClose={onClose}
            actions={
                <button className="icon-btn" aria-label="Thêm nhạc" onClick={onAdd}>
                    <Plus size={18} />
                </button>
            }
        >
            <input ref={relinkInput} type="file" accept={ACCEPT} multiple hidden onChange={(e) => e.target.files && player.addFiles(e.target.files, { play: false }).then(() => (e.target.value = ''))} />

            {importing && (
                <div className="mb-3 rounded-xl bg-white/[0.04] px-3 py-2.5 text-[12px] text-white/60">
                    Đang đọc thông tin bài hát… {importing.done}/{importing.total}
                    <div className="mt-2 h-[2px] overflow-hidden rounded bg-white/10">
                        <div className="h-full bg-[rgb(var(--a))] transition-[width]" style={{ width: (importing.done / Math.max(1, importing.total)) * 100 + '%' }} />
                    </div>
                </div>
            )}

            {tracks.length > 6 && (
                <label className="mb-3 flex items-center gap-2 rounded-xl bg-black/30 px-3 py-2 text-white/50 focus-within:text-white">
                    <Search size={14} />
                    <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Tìm bài hát, nghệ sĩ…"
                        className="w-full bg-transparent text-[13px] text-white outline-none placeholder:text-white/30"
                    />
                </label>
            )}

            {restoring ? (
                <div className="space-y-2" aria-busy="true">
                    {[0, 1, 2].map((i) => (
                        <div key={i} className="flex animate-pulse items-center gap-3 px-2 py-2">
                            <div className="h-[42px] w-[42px] rounded-xl bg-white/[0.06]" />
                            <div className="flex-1 space-y-2">
                                <div className="h-3 w-2/3 rounded bg-white/[0.06]" />
                                <div className="h-2.5 w-1/3 rounded bg-white/[0.05]" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : !tracks.length ? (
                <div className="py-12 text-center">
                    <p className="text-[13px] leading-relaxed text-white/50">
                        Danh sách đang trống.
                        <br />
                        Thêm file MP3, link YouTube hoặc Spotify.
                    </p>
                    <button className="btn-primary mt-5" onClick={onAdd}>
                        <Plus size={16} /> Thêm nhạc
                    </button>
                </div>
            ) : q ? (
                <ul className="space-y-1">
                    {shown.map((t, i) => (
                        <li key={t.id}>
                            <Row track={t} index={i} draggable={false} onRelink={() => relinkInput.current?.click()} />
                        </li>
                    ))}
                    {!shown.length && <li className="py-8 text-center text-[13px] text-white/40">Không tìm thấy “{query}”.</li>}
                </ul>
            ) : (
                <Reorder.Group axis="y" values={tracks.map((t) => t.id)} onReorder={(ids) => player.reorder(ids as string[])} className="space-y-1">
                    {tracks.map((t, i) => (
                        <Row key={t.id} track={t} index={i} draggable onRelink={() => relinkInput.current?.click()} />
                    ))}
                </Reorder.Group>
            )}

            {tracks.length > 0 && (
                <div className="mt-6 flex justify-center">
                    {confirmClear ? (
                        <div className="flex items-center gap-2 text-[12.5px] text-white/70">
                            Xoá toàn bộ danh sách?
                            <button
                                className="rounded-full bg-[rgb(var(--c)/0.2)] px-3 py-1.5 text-white hover:bg-[rgb(var(--c)/0.35)]"
                                onClick={() => {
                                    player.clear();
                                    setConfirmClear(false);
                                }}
                            >
                                Xoá
                            </button>
                            <button className="rounded-full px-3 py-1.5 text-white/60 hover:text-white" onClick={() => setConfirmClear(false)}>
                                Huỷ
                            </button>
                        </div>
                    ) : (
                        <button className="inline-flex items-center gap-1.5 text-[12px] text-white/40 hover:text-white/80" onClick={() => setConfirmClear(true)}>
                            <Trash2 size={13} /> Xoá danh sách
                        </button>
                    )}
                </div>
            )}
        </Drawer>
    );
}
