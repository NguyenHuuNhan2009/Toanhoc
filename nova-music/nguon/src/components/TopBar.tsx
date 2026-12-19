import { AnimatePresence, motion } from 'framer-motion';
import { Camera, EyeOff, Maximize, Minimize, Plus, SlidersHorizontal, Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { motion as beat } from '../audio/motion';
import { ticker } from '../lib/ticker';
import { useSettings } from '../store/settings';
import type { CameraMode } from '../types';
import { MODES } from '../visualizer/engine/modes';
import { AnalysisBadge } from './PlayerBar';
import { Tooltip } from './ui';

export const CAMERA_MODES: { value: CameraMode; label: string; hint: string }[] = [
    { value: 'cinematic', label: 'Điện ảnh', hint: 'Bay vòng chậm, nhịp theo nhạc' },
    { value: 'fly', label: 'Bay xuyên', hint: 'Lướt tầm thấp qua thế giới' },
    { value: 'overview', label: 'Toàn cảnh', hint: 'Quan sát từ trên cao' },
    { value: 'orbit', label: 'Quỹ đạo', hint: 'Kéo để xoay, cuộn để thu phóng' }
];

function Wordmark() {
    const glow = useRef<HTMLSpanElement>(null);
    useEffect(
        () =>
            ticker.add(() => {
                if (glow.current) glow.current.style.opacity = String(0.25 + Math.min(1, beat.pulse * 0.9 + beat.energy * 0.5) * 0.75);
            }, 23),
        []
    );
    return (
        <div className="pointer-events-auto select-none">
            <div className="relative font-display text-[19px] font-bold tracking-[0.42em] text-white">
                <span ref={glow} className="glow-text absolute inset-0 text-[rgb(var(--a))] blur-[6px]" aria-hidden="true">
                    NOVA
                </span>
                <span className="relative">NOVA</span>
                <span className="ml-1 align-top text-[9px] font-medium tracking-[0.5em] text-white/45">MUSIC</span>
            </div>
            <div className="mt-1.5 hidden sm:block">
                <AnalysisBadge />
            </div>
        </div>
    );
}

export function ModeTabs() {
    const mode = useSettings((s) => s.mode);
    const fav = useSettings((s) => s.favoriteMode);
    const set = useSettings((s) => s.set);
    return (
        <nav aria-label="Chế độ không gian 3D" className="nova-scroll pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto px-1">
            {MODES.map((m) => {
                const active = m.id === mode;
                return (
                    <button
                        key={m.id}
                        onClick={() => set({ mode: m.id })}
                        aria-pressed={active}
                        title={`${m.name} — ${m.tagline} (phím ${m.index + 1})`}
                        aria-label={m.name}
                        className={`focus-ring relative shrink-0 rounded-full px-3 py-2 font-display text-[10px] tracking-[0.2em] whitespace-nowrap transition-colors ${
                            active ? 'text-white' : 'text-white/45 hover:text-white/85'
                        }`}
                    >
                        <span className={`mr-1.5 ${active ? 'text-neon' : 'text-white/30'}`}>{String(m.index + 1).padStart(2, '0')}</span>
                        {active ? m.name : m.short}
                        {fav === m.id && <Star size={9} className="ml-1 inline -translate-y-[1px] text-neon" fill="currentColor" />}
                        {active && (
                            <motion.span
                                layoutId="mode-underline"
                                className="absolute inset-x-3 -bottom-px h-px bg-[rgb(var(--a))] shadow-[0_0_10px_rgb(var(--a))]"
                                transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                            />
                        )}
                    </button>
                );
            })}
        </nav>
    );
}

function CameraMenu() {
    const [open, setOpen] = useState(false);
    const cameraMode = useSettings((s) => s.cameraMode);
    const autoRotate = useSettings((s) => s.autoRotate);
    const set = useSettings((s) => s.set);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
        window.addEventListener('pointerdown', close);
        return () => window.removeEventListener('pointerdown', close);
    }, [open]);
    return (
        <div ref={ref} className="relative">
            <Tooltip text="Camera (C)">
                <button className={`icon-btn ${open ? 'is-on' : ''}`} aria-label="Chế độ camera" aria-expanded={open} onClick={() => setOpen(!open)}>
                    <Camera size={18} />
                </button>
            </Tooltip>
            <AnimatePresence>
                {open && (
                    <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ duration: 0.18 }}
                        className="glass-strong absolute top-12 right-0 z-50 w-64 rounded-2xl p-2"
                    >
                        {CAMERA_MODES.map((c) => (
                            <button
                                key={c.value}
                                onClick={() => {
                                    set({ cameraMode: c.value });
                                    setOpen(false);
                                }}
                                className={`focus-ring block w-full rounded-xl px-3 py-2 text-left transition-colors ${
                                    cameraMode === c.value ? 'bg-[rgb(var(--a)/0.12)]' : 'hover:bg-white/5'
                                }`}
                            >
                                <span className={`block text-[13px] ${cameraMode === c.value ? 'text-neon' : 'text-white/90'}`}>{c.label}</span>
                                <span className="block text-[11.5px] text-white/40">{c.hint}</span>
                            </button>
                        ))}
                        <div className="mx-3 my-1 h-px bg-white/8" />
                        <button
                            onClick={() => set({ autoRotate: !autoRotate, cameraMode: 'orbit' })}
                            className="focus-ring flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] text-white/90 hover:bg-white/5"
                        >
                            Tự động xoay
                            <span className={`text-[11px] ${autoRotate ? 'text-neon' : 'text-white/40'}`}>{autoRotate ? 'BẬT' : 'TẮT'}</span>
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export function TopBar({
    onAdd,
    onControls,
    controlsOpen,
    onHideUi,
    fullscreen,
    onFullscreen
}: {
    onAdd: () => void;
    onControls: () => void;
    controlsOpen: boolean;
    onHideUi: () => void;
    fullscreen: boolean;
    onFullscreen: (() => void) | null;
}) {
    return (
        <header className="pointer-events-none flex flex-col gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
            <div className="flex items-start justify-between gap-4">
                <Wordmark />
                <div className="hidden min-w-0 flex-1 justify-center lg:flex">
                    <ModeTabs />
                </div>
                <div className="pointer-events-auto flex items-center gap-0.5 rounded-full">
                    <Tooltip text="Thêm nhạc">
                        <button className="icon-btn" aria-label="Thêm nhạc" onClick={onAdd}>
                            <Plus size={19} />
                        </button>
                    </Tooltip>
                    <Tooltip text="Bảng điều khiển (P)">
                        <button className={`icon-btn ${controlsOpen ? 'is-on' : ''}`} aria-label="Bảng điều khiển nâng cao" onClick={onControls}>
                            <SlidersHorizontal size={18} />
                        </button>
                    </Tooltip>
                    <CameraMenu />
                    <Tooltip text="Ẩn giao diện (H)">
                        <button className="icon-btn" aria-label="Ẩn toàn bộ giao diện" onClick={onHideUi}>
                            <EyeOff size={18} />
                        </button>
                    </Tooltip>
                    {onFullscreen && (
                        <Tooltip text={fullscreen ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)'}>
                            <button className="icon-btn" aria-label="Toàn màn hình" onClick={onFullscreen}>
                                {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
                            </button>
                        </Tooltip>
                    )}
                </div>
            </div>
            <div className="flex justify-center lg:hidden">
                <ModeTabs />
            </div>
        </header>
    );
}

export function ModeTitle() {
    const mode = useSettings((s) => s.mode);
    const [shown, setShown] = useState<string | null>(null);
    const first = useRef(true);
    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        setShown(mode);
        const t = setTimeout(() => setShown(null), 2300);
        return () => clearTimeout(t);
    }, [mode]);
    const info = MODES.find((m) => m.id === shown);
    return (
        <AnimatePresence>
            {info && (
                <motion.div
                    key={info.id}
                    initial={{ opacity: 0, letterSpacing: '0.9em', filter: 'blur(8px)' }}
                    animate={{ opacity: 1, letterSpacing: '0.45em', filter: 'blur(0px)' }}
                    exit={{ opacity: 0, filter: 'blur(6px)' }}
                    transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                    className="pointer-events-none fixed inset-x-0 top-[36%] z-20 text-center"
                >
                    <div className="font-display text-[clamp(22px,4.2vw,46px)] font-bold text-white glow-text">{info.name}</div>
                    <div className="mt-3 text-[13px] tracking-[0.2em] text-white/55 uppercase">{info.tagline}</div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
