import { motion } from 'framer-motion';
import {
    ListMusic,
    LoaderCircle,
    Pause,
    Play,
    Repeat,
    Repeat1,
    Shuffle,
    SkipBack,
    SkipForward,
    Volume1,
    Volume2,
    VolumeX
} from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { frame } from '../audio/analysis';
import { motion as beat } from '../audio/motion';
import { formatTime } from '../lib/format';
import { ticker } from '../lib/ticker';
import { player } from '../player/controller';
import { currentTrack, usePlayer } from '../store/player';
import { useSettings } from '../store/settings';
import { SourceIcon, sourceLabel } from './BrandIcons';
import { Cover } from './Cover';
import { RecognizeButton } from './Recognize';
import { Tooltip } from './ui';

function ProgressBar({ compact }: { compact?: boolean }) {
    const duration = usePlayer((s) => s.duration);
    const hasTrack = usePlayer((s) => !!s.currentId);
    const fill = useRef<HTMLDivElement>(null);
    const knob = useRef<HTMLDivElement>(null);
    const cur = useRef<HTMLSpanElement>(null);
    const bar = useRef<HTMLDivElement>(null);
    const [drag, setDrag] = useState<number | null>(null);
    const dragRef = useRef<number | null>(null);
    dragRef.current = drag;

    // vẽ tiến trình mỗi khung hình mà không render lại React
    useEffect(() => {
        let lastText = '';
        return ticker.add(() => {
            const d = usePlayer.getState().duration;
            const pos = dragRef.current != null ? dragRef.current * d : player.position();
            const r = d > 0 ? Math.min(1, Math.max(0, pos / d)) : 0;
            if (fill.current) fill.current.style.transform = `scaleX(${r})`;
            if (knob.current) knob.current.style.left = r * 100 + '%';
            const t = formatTime(pos);
            if (t !== lastText && cur.current) {
                cur.current.textContent = t;
                lastText = t;
            }
        }, 20);
    }, []);

    const seekable = hasTrack && duration > 0;
    const ratioAt = (e: RPointerEvent) => {
        const r = bar.current!.getBoundingClientRect();
        return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    };

    return (
        <div className={`flex items-center gap-3 ${compact ? 'text-[10.5px]' : 'text-[11px]'} tabular-nums text-white/50`}>
            <span ref={cur} className="w-10 text-right">
                0:00
            </span>
            <div
                ref={bar}
                role="slider"
                tabIndex={seekable ? 0 : -1}
                aria-label="Vị trí phát"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={Math.round(player.position())}
                aria-disabled={!seekable}
                className={`focus-ring group relative h-4 flex-1 ${seekable ? 'cursor-pointer' : 'cursor-default'}`}
                onPointerDown={(e) => {
                    if (!seekable) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDrag(ratioAt(e));
                }}
                onPointerMove={(e) => drag != null && setDrag(ratioAt(e))}
                onPointerUp={(e) => {
                    if (drag == null) return;
                    player.seek(ratioAt(e) * duration);
                    setDrag(null);
                }}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => {
                    if (!seekable) return;
                    if (e.key === 'ArrowRight') player.seekBy(5);
                    else if (e.key === 'ArrowLeft') player.seekBy(-5);
                    else return;
                    e.preventDefault();
                    e.stopPropagation();
                }}
            >
                <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-white/10 transition-[height] group-hover:h-[5px]">
                    <div
                        ref={fill}
                        className="h-full origin-left rounded-full bg-[linear-gradient(90deg,rgb(var(--b)),rgb(var(--a)))] shadow-[0_0_12px_rgb(var(--a)/0.8)]"
                        style={{ transform: 'scaleX(0)' }}
                    />
                </div>
                <div
                    ref={knob}
                    className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_10px_rgb(var(--a))] transition-opacity ${
                        seekable ? 'opacity-0 group-hover:opacity-100' : 'opacity-0'
                    } ${drag != null ? 'opacity-100' : ''}`}
                />
            </div>
            <span className="w-10">{duration > 0 ? formatTime(duration) : '--:--'}</span>
        </div>
    );
}

function VolumeControl() {
    const volume = useSettings((s) => s.volume);
    const muted = useSettings((s) => s.muted);
    const set = useSettings((s) => s.set);
    const kind = usePlayer((s) => currentTrack(s)?.kind);
    const disabled = kind === 'spotify';
    const Icon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
    const v = muted ? 0 : volume;
    return (
        <div className="flex items-center gap-1.5" title={disabled ? 'Spotify Embed không cho chỉnh âm lượng qua API — dùng âm lượng của thiết bị' : undefined}>
            <button className="icon-btn" onClick={() => set({ muted: !muted })} aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'} aria-pressed={muted} disabled={disabled}>
                <Icon size={18} />
            </button>
            <input
                type="range"
                aria-label="Âm lượng"
                className="nova-range w-24"
                min={0}
                max={1}
                step={0.01}
                value={v}
                disabled={disabled}
                style={{ ['--p' as string]: v * 100 + '%' }}
                onChange={(e) => set({ volume: Number(e.target.value), muted: false })}
            />
        </div>
    );
}

/** Trạng thái phân tích: trực tiếp / micro / nguồn nhúng không đọc được âm thanh */
export function AnalysisBadge() {
    const micOn = usePlayer((s) => s.micOn);
    const kind = usePlayer((s) => currentTrack(s)?.kind);
    const status = usePlayer((s) => s.status);
    const meter = useRef<HTMLSpanElement[]>([]);
    const bpmRef = useRef<HTMLSpanElement>(null);
    useEffect(
        () =>
            ticker.add(() => {
                const vals = [beat.bass, frame.lowMid, beat.mid, beat.treble, beat.energy];
                meter.current.forEach((el, i) => el && (el.style.transform = `scaleY(${0.12 + Math.min(1, vals[i] * 1.3) * 0.88})`));
                if (bpmRef.current) {
                    const t = frame.bpm ? `${frame.bpm} BPM` : '';
                    if (bpmRef.current.textContent !== t) bpmRef.current.textContent = t;
                }
            }, 21),
        []
    );
    const embed = !micOn && (kind === 'youtube' || kind === 'spotify');
    const live = micOn || (kind === 'file' && status === 'playing');
    return (
        <div className="flex items-center gap-2 text-[10px] tracking-[0.18em] text-white/45 uppercase">
            <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((i) => (
                    <span
                        key={i}
                        ref={(el) => {
                            if (el) meter.current[i] = el;
                        }}
                        className="h-3 w-[3px] origin-bottom rounded-sm bg-[rgb(var(--a))]"
                        style={{ transform: 'scaleY(0.12)', opacity: live ? 0.9 : 0.35 }}
                    />
                ))}
            </span>
            {embed ? (
                <button onClick={() => player.toggleMic()} className="hover:text-white" title="Trình duyệt không cho đọc âm thanh bên trong khung YouTube/Spotify. Bật micro để thế giới 3D nghe nhạc thật.">
                    Nguồn nhúng · <span className="text-neon">bật micro</span>
                </button>
            ) : micOn ? (
                <span>Micro · đang nghe</span>
            ) : live ? (
                <span>Phân tích trực tiếp</span>
            ) : (
                <span>Chờ âm thanh</span>
            )}
            <span ref={bpmRef} className="text-neon" />
        </div>
    );
}

export function PlayerBar({ onOpenPlaylist, playlistOpen }: { onOpenPlaylist: () => void; playlistOpen: boolean }) {
    const track = usePlayer(currentTrack);
    const status = usePlayer((s) => s.status);
    const loadingText = usePlayer((s) => s.loadingText);
    const buffering = usePlayer((s) => s.buffering);
    const count = usePlayer((s) => s.tracks.length);
    const shuffle = useSettings((s) => s.shuffle);
    const repeat = useSettings((s) => s.repeat);
    const set = useSettings((s) => s.set);
    const playing = status === 'playing';
    const busy = status === 'loading' || buffering;
    const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat;
    const playRing = useRef<HTMLSpanElement>(null);

    // vòng sáng quanh nút phát co giãn theo beat thật
    useEffect(
        () =>
            ticker.add(() => {
                const el = playRing.current;
                if (!el) return;
                const b = Math.min(1.2, beat.pulse);
                el.style.transform = `scale(${1 + b * 0.22})`;
                el.style.opacity = String(0.25 + b * 0.75);
            }, 22),
        []
    );

    const playBtn = (
        <button
            onClick={() => player.toggle()}
            disabled={!count}
            aria-label={playing ? 'Tạm dừng' : 'Phát'}
            className="focus-ring relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-black transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
        >
            <span ref={playRing} className="pointer-events-none absolute -inset-1.5 rounded-full border border-[rgb(var(--a)/0.8)] shadow-[0_0_24px_rgb(var(--a)/0.6)]" />
            {busy && playing === false ? (
                <LoaderCircle size={20} className="animate-spin" />
            ) : playing ? (
                <Pause size={20} fill="currentColor" />
            ) : (
                <Play size={20} fill="currentColor" className="translate-x-[1px]" />
            )}
        </button>
    );

    const controls = (
        <div className="flex items-center gap-1 sm:gap-2">
            <Tooltip text={shuffle ? 'Tắt trộn bài (S)' : 'Trộn bài (S)'}>
                <button className="icon-btn" aria-pressed={shuffle} aria-label="Trộn bài" onClick={() => set({ shuffle: !shuffle })}>
                    <Shuffle size={17} />
                </button>
            </Tooltip>
            <button className="icon-btn" aria-label="Bài trước" onClick={() => player.prev()} disabled={!count}>
                <SkipBack size={19} fill="currentColor" />
            </button>
            {playBtn}
            <button className="icon-btn" aria-label="Bài tiếp theo" onClick={() => player.next()} disabled={!count}>
                <SkipForward size={19} fill="currentColor" />
            </button>
            <Tooltip text={repeat === 'off' ? 'Lặp lại: tắt (R)' : repeat === 'all' ? 'Lặp lại cả danh sách (R)' : 'Lặp lại một bài (R)'}>
                <button
                    className="icon-btn"
                    aria-pressed={repeat !== 'off'}
                    aria-label="Chế độ lặp lại"
                    onClick={() => set({ repeat: repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off' })}
                >
                    <RepeatIcon size={17} />
                </button>
            </Tooltip>
        </div>
    );

    const info = (
        <div className="flex min-w-0 items-center gap-3">
            <Cover track={track} size={48} />
            <div className="min-w-0">
                <div className="truncate text-[14px] font-medium text-white" title={track?.title}>
                    {track ? track.title : 'Chưa chọn bài hát'}
                </div>
                <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-white/50">
                    {track && (
                        <span className="shrink-0 text-white/60" title={sourceLabel(track.kind, track.format, !!track.demoUrl)}>
                            <SourceIcon kind={track.kind} demo={!!track.demoUrl} size={12} />
                        </span>
                    )}
                    <span className="truncate">
                        {status === 'loading' && loadingText ? loadingText : track ? track.artist : 'Thêm nhạc để bắt đầu'}
                    </span>
                </div>
            </div>
            {track && <RecognizeButton track={track} className="-ml-1 shrink-0 text-white/45" />}
        </div>
    );

    return (
        <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="glass pointer-events-auto mx-auto w-full max-w-[1040px] rounded-[22px] px-4 pt-2.5 pb-3 sm:px-5"
        >
            {/* máy tính */}
            <div className="hidden items-center gap-6 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                {info}
                {controls}
                <div className="flex items-center justify-end gap-1">
                    <VolumeControl />
                    <button className={`icon-btn ${playlistOpen ? 'is-on' : ''}`} aria-label="Danh sách phát (L)" onClick={onOpenPlaylist}>
                        <ListMusic size={19} />
                    </button>
                </div>
            </div>
            {/* điện thoại / máy tính bảng dọc */}
            <div className="md:hidden">
                <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">{info}</div>
                    <button className={`icon-btn ${playlistOpen ? 'is-on' : ''}`} aria-label="Danh sách phát" onClick={onOpenPlaylist}>
                        <ListMusic size={19} />
                    </button>
                </div>
                <div className="mt-2 flex justify-center">{controls}</div>
            </div>
            <div className="mt-1.5 md:mt-2">
                <ProgressBar />
            </div>
        </motion.div>
    );
}
