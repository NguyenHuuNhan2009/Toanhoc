import { RotateCcw, Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { frame } from '../audio/analysis';
import { formatBytes } from '../lib/format';
import { storageEstimate } from '../lib/idb';
import { PALETTES } from '../lib/palettes';
import { ticker } from '../lib/ticker';
import { player } from '../player/controller';
import { usePlayer } from '../store/player';
import { useSettings } from '../store/settings';
import { toast } from '../store/toasts';
import type { Quality } from '../types';
import { MODES } from '../visualizer/engine/modes';
import { engineRef } from '../visualizer/VisualizerCanvas';
import { CAMERA_MODES } from './TopBar';
import { Drawer, Section, Segmented, Slider, Toggle } from './ui';

const pct = (v: number) => Math.round(v * 100) + '%';
const times = (v: number) => '×' + v.toFixed(2).replace('.', ',');
const fmtCount = (n: number) => n.toLocaleString('vi-VN');

/** Đèn báo beat + thước onset/ngưỡng: thấy ngay độ nhạy đang hợp lý chưa */
function BeatMeter() {
    const dot = useRef<HTMLSpanElement>(null);
    const onset = useRef<HTMLSpanElement>(null);
    const thr = useRef<HTMLSpanElement>(null);
    useEffect(
        () =>
            ticker.add(() => {
                if (dot.current) {
                    dot.current.style.opacity = String(0.15 + frame.beat * 0.85);
                    dot.current.style.transform = `scale(${1 + frame.beat * 0.6})`;
                }
                const scale = 0.12;
                if (onset.current) onset.current.style.width = Math.min(100, (frame.onset / scale) * 100) + '%';
                if (thr.current) thr.current.style.left = Math.min(100, (frame.threshold / scale) * 100) + '%';
            }, 24),
        []
    );
    return (
        <div className="flex items-center gap-3 rounded-xl bg-black/30 px-3 py-2.5">
            <span ref={dot} className="h-2.5 w-2.5 shrink-0 rounded-full bg-[rgb(var(--a))] shadow-[0_0_12px_rgb(var(--a))]" />
            <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
                <span ref={onset} className="absolute inset-y-0 left-0 rounded-full bg-white/50" />
                <span ref={thr} className="absolute inset-y-[-2px] w-[2px] bg-[rgb(var(--c))]" />
            </div>
            <span className="text-[10.5px] text-white/40">beat</span>
        </div>
    );
}

function Stats() {
    const [, force] = useState(0);
    useEffect(() => {
        const t = setInterval(() => force((x) => x + 1), 1000);
        return () => clearInterval(t);
    }, []);
    const s = engineRef.current?.stats;
    if (!s) return null;
    return (
        <p className="text-[11.5px] leading-relaxed text-white/40 tabular-nums">
            {fmtCount(s.voxels)} khối voxel · {fmtCount(s.particles)} hạt · {Math.round(s.fps)} khung/giây · độ phân giải ×{s.dpr.toFixed(2)}
            {s.bloom ? '' : ' · bloom tạm tắt'} · cấu hình {s.tier === 'high' ? 'mạnh' : s.tier === 'medium' ? 'vừa' : 'tiết kiệm'}
            {s.software && ' · trình duyệt đang vẽ bằng CPU, hãy bật tăng tốc phần cứng để mượt hơn'}
        </p>
    );
}

function StorageInfo() {
    const remember = useSettings((s) => s.rememberFiles);
    const set = useSettings((s) => s.set);
    const tracks = usePlayer((s) => s.tracks.length);
    const [usage, setUsage] = useState<string | null>(null);
    useEffect(() => {
        storageEstimate().then((e) => e && setUsage(formatBytes(e.usage)));
    }, [tracks]);
    return (
        <>
            <Toggle
                label="Ghi nhớ file nhạc trên máy này"
                hint={`Lưu trong bộ nhớ trình duyệt (IndexedDB) để danh sách phát còn nguyên khi mở lại.${usage ? ' Đang dùng ' + usage + '.' : ''}`}
                checked={remember}
                onChange={(v) => set({ rememberFiles: v })}
            />
            <button
                className="text-[12px] text-white/40 underline-offset-4 hover:text-white/80 hover:underline"
                onClick={async () => {
                    await player.forgetStoredFiles();
                    toast.success('Đã xoá file nhạc đã lưu', 'Danh sách vẫn phát được trong phiên này.');
                    storageEstimate().then((e) => e && setUsage(formatBytes(e.usage)));
                }}
            >
                Xoá file nhạc đã lưu
            </button>
        </>
    );
}

export function ControlPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
    const s = useSettings();
    const set = s.set;
    const max = engineRef.current?.stats.particleMax ?? 1_000_000;
    const micOn = usePlayer((st) => st.micOn);
    const modeName = MODES.find((m) => m.id === s.mode)?.name;

    return (
        <Drawer
            open={open}
            side="left"
            title="BẢNG ĐIỀU KHIỂN"
            subtitle="Mọi thay đổi áp dụng trực tiếp lên không gian 3D"
            onClose={onClose}
            width={360}
            actions={
                <button className="icon-btn" aria-label="Khôi phục mặc định" title="Khôi phục mặc định" onClick={() => s.resetVisual()}>
                    <RotateCcw size={16} />
                </button>
            }
        >
            <div className="space-y-7">
                <Section title="THẾ GIỚI">
                    <Slider
                        label="Số hạt"
                        hint="Particles"
                        value={s.particleAmount}
                        min={0.05}
                        max={1}
                        step={0.01}
                        format={(v) => fmtCount(Math.round((v * max) / 1000) * 1000)}
                        onChange={(v) => set({ particleAmount: v })}
                    />
                    <Slider label="Mật độ voxel" hint="Voxel density" value={s.voxelDensity} min={0.3} max={1.6} format={times} onChange={(v) => set({ voxelDensity: v })} />
                    <Slider label="Độ cao địa hình" hint="Terrain height" value={s.terrainHeight} min={0.3} max={2} format={times} onChange={(v) => set({ terrainHeight: v })} />
                    <Slider label="Sương mù" hint="Fog density" value={s.fogDensity} min={0.2} max={2.5} format={times} onChange={(v) => set({ fogDensity: v })} />
                </Section>

                <Section title="ÂM THANH">
                    <Slider label="Độ nhạy bass" hint="Bass sensitivity" value={s.bassSensitivity} min={0} max={1} format={pct} onChange={(v) => set({ bassSensitivity: v })} />
                    <Slider label="Cường độ beat" hint="Beat intensity" value={s.beatIntensity} min={0} max={2} format={times} onChange={(v) => set({ beatIntensity: v })} />
                    <BeatMeter />
                    <Toggle
                        label="Nghe qua micro"
                        hint="Cho thế giới 3D phản ứng với YouTube, Spotify hoặc nhạc bên ngoài. Âm thanh micro chỉ được phân tích, không ghi lại."
                        checked={micOn}
                        onChange={() => player.toggleMic()}
                    />
                </Section>

                <Section title="ÁNH SÁNG">
                    <Slider label="Phát sáng" hint="Glow intensity" value={s.glowIntensity} min={0} max={2} format={times} onChange={(v) => set({ glowIntensity: v })} />
                    <Slider label="Bloom" hint="Bloom intensity" value={s.bloomIntensity} min={0} max={2.5} format={times} onChange={(v) => set({ bloomIntensity: v })} />
                    <div>
                        <div className="mb-2 text-[13px] text-white/85">
                            Bảng màu <span className="ml-2 text-[10px] uppercase tracking-[0.14em] text-white/30">Color palette</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                            {PALETTES.map((p) => (
                                <button
                                    key={p.id}
                                    onClick={() => set({ paletteId: p.id })}
                                    aria-pressed={s.paletteId === p.id}
                                    className={`focus-ring rounded-xl p-2 text-left transition-colors ${
                                        s.paletteId === p.id ? 'bg-white/[0.07] shadow-[inset_0_0_0_1px_rgb(var(--a)/0.45)]' : 'hover:bg-white/[0.04]'
                                    }`}
                                >
                                    <span className="flex h-5 overflow-hidden rounded-md" style={{ background: p.fog }}>
                                        {p.colors.map((c) => (
                                            <span key={c} className="flex-1" style={{ background: c, boxShadow: `0 0 10px ${c}` }} />
                                        ))}
                                    </span>
                                    <span className="mt-1.5 block truncate text-[11px] text-white/60">{p.name}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </Section>

                <Section title="CAMERA">
                    <Segmented
                        label="Chế độ camera"
                        value={s.cameraMode}
                        options={CAMERA_MODES.map((c) => ({ value: c.value, label: c.label }))}
                        onChange={(v) => set({ cameraMode: v })}
                    />
                    <p className="-mt-1 text-[11.5px] text-white/40">{CAMERA_MODES.find((c) => c.value === s.cameraMode)?.hint}. Kéo trên không gian 3D để tự xoay.</p>
                    <Slider label="Tốc độ camera" hint="Camera speed" value={s.cameraSpeed} min={0} max={2} format={times} onChange={(v) => set({ cameraSpeed: v })} />
                    <Toggle label="Tự động xoay (chế độ Quỹ đạo)" checked={s.autoRotate} onChange={(v) => set({ autoRotate: v })} />
                </Section>

                <Section title="CHẾ ĐỘ YÊU THÍCH">
                    <button
                        onClick={() => set({ favoriteMode: s.favoriteMode === s.mode ? null : s.mode })}
                        className="btn-ghost w-full justify-between"
                        aria-pressed={s.favoriteMode === s.mode}
                    >
                        <span>{s.favoriteMode === s.mode ? `${modeName} là chế độ yêu thích` : `Lưu ${modeName} làm yêu thích`}</span>
                        <Star size={15} className={s.favoriteMode === s.mode ? 'text-neon' : ''} fill={s.favoriteMode === s.mode ? 'currentColor' : 'none'} />
                    </button>
                    <p className="-mt-1 text-[11.5px] text-white/40">Ứng dụng sẽ mở ở chế độ này vào lần sau.</p>
                </Section>

                <Section title="HIỆU NĂNG">
                    <Segmented<Quality>
                        label="Chất lượng hình ảnh"
                        value={s.quality}
                        options={[
                            { value: 'auto', label: 'Tự động' },
                            { value: 'high', label: 'Cao' },
                            { value: 'medium', label: 'Vừa' },
                            { value: 'low', label: 'Nhẹ' }
                        ]}
                        onChange={(v) => set({ quality: v })}
                    />
                    <Stats />
                </Section>

                <Section title="DỮ LIỆU">
                    <StorageInfo />
                </Section>

                <Section title="PHÍM TẮT">
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12px]">
                        {[
                            ['Space', 'Phát / tạm dừng'],
                            ['← →', 'Tua 5 giây'],
                            ['Shift + ← →', 'Bài trước / bài sau'],
                            ['↑ ↓', 'Âm lượng'],
                            ['M', 'Tắt tiếng'],
                            ['1 – 6', 'Đổi chế độ không gian'],
                            ['C', 'Đổi chế độ camera'],
                            ['H', 'Ẩn / hiện giao diện'],
                            ['F', 'Toàn màn hình'],
                            ['L / P', 'Danh sách phát / bảng điều khiển'],
                            ['Ctrl + V', 'Dán link YouTube / Spotify']
                        ].map(([k, v]) => (
                            <div key={k} className="contents">
                                <dt className="font-mono text-neon">{k}</dt>
                                <dd className="text-white/55">{v}</dd>
                            </div>
                        ))}
                    </dl>
                </Section>
            </div>
        </Drawer>
    );
}
