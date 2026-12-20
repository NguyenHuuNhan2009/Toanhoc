import { useMemo } from 'react';
import { EQ_BANDS, EQ_MAX_DB } from '../audio/AudioEngine';
import { eqCurve, logFrequencies } from '../audio/eqCurve';
import { EQ_PRESETS, matchEqPreset, useSettings, type EqPresetId } from '../store/settings';
import { Section, Segmented, Slider, Toggle } from './ui';

const W = 300;
const H = 88;
const FREQS = logFrequencies(96);
const RANGE = EQ_MAX_DB + 1;

const x = (i: number) => (i / (FREQS.length - 1)) * W;
const y = (db: number) => H / 2 - (Math.max(-RANGE, Math.min(RANGE, db)) / RANGE) * (H / 2 - 4);
/** vị trí ngang (0..W) của một tần số trên thang log 20 Hz – 20 kHz */
const fx = (f: number) => (Math.log(f / 20) / Math.log(1000)) * W;

const fmtDb = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1).replace('.', ',').replace(',0', '') + ' dB';
const fmtXf = (v: number) => (v === 0 ? 'Tắt' : v.toFixed(1).replace('.', ',').replace(',0', '') + ' giây');

/** Đường đáp tuyến tần số của EQ (thang log, ±15 dB) */
function EqCurve({ gains, on }: { gains: number[]; on: boolean }) {
    const path = useMemo(() => {
        const db = eqCurve(on ? gains : [0, 0, 0, 0, 0], FREQS);
        return db.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d).toFixed(1)}`).join('');
    }, [gains, on]);
    return (
        <svg viewBox={`0 0 ${W} ${H}`} className="h-[88px] w-full rounded-xl bg-black/30" aria-hidden="true" preserveAspectRatio="none">
            <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="rgb(255 255 255 / 0.12)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
            {EQ_BANDS.map((b) => (
                <line key={b.freq} x1={fx(b.freq)} x2={fx(b.freq)} y1={4} y2={H - 4} stroke="rgb(255 255 255 / 0.06)" vectorEffect="non-scaling-stroke" />
            ))}
            <path d={`${path}L${W},${H}L0,${H}Z`} fill="rgb(var(--a) / 0.12)" />
            <path d={path} fill="none" stroke="rgb(var(--a))" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
    );
}

/** Bộ chỉnh âm 5 dải + chuyển bài mượt */
export function EqSection() {
    const eqOn = useSettings((s) => s.eqOn);
    const gains = useSettings((s) => s.eqGains);
    const crossfade = useSettings((s) => s.crossfade);
    const set = useSettings((s) => s.set);
    const preset = matchEqPreset(gains);
    const ids = Object.keys(EQ_PRESETS) as EqPresetId[];

    return (
        <Section title="ÂM THANH · EQ">
            <Toggle
                label="Bộ chỉnh âm (EQ)"
                hint="Chỉnh âm trầm, trung, cao cho nhạc từ file. Có bộ giới hạn chống vỡ tiếng khi tăng mạnh. YouTube và Spotify phát trong khung nhúng nên không chỉnh được."
                checked={eqOn}
                onChange={(v) => set({ eqOn: v })}
            />
            <Segmented<EqPresetId | 'custom'>
                label="Preset EQ"
                columns={3}
                value={eqOn ? (preset ?? 'custom') : 'flat'}
                options={[...ids.map((id) => ({ value: id, label: EQ_PRESETS[id].name })), { value: 'custom' as const, label: 'Tuỳ chỉnh' }]}
                onChange={(v) => v !== 'custom' && set({ eqGains: [...EQ_PRESETS[v].gains], eqOn: v !== 'flat' || eqOn })}
            />
            <EqCurve gains={gains} on={eqOn} />
            <p className="-mt-1 text-[11.5px] text-white/40">
                {!eqOn ? 'Đang tắt — âm thanh giữ nguyên bản gốc' : preset ? EQ_PRESETS[preset].hint : 'Tuỳ chỉnh theo ý bạn'}. Thế giới 3D phân tích nhạc sau EQ, nên tăng bass thì địa hình cũng nâng cao hơn.
            </p>
            <div className={eqOn ? 'space-y-3.5' : 'space-y-3.5 opacity-60'}>
                {EQ_BANDS.map((b, i) => (
                    <Slider
                        key={b.freq}
                        label={b.hint}
                        hint={b.label}
                        value={gains[i] ?? 0}
                        min={-EQ_MAX_DB}
                        max={EQ_MAX_DB}
                        step={0.5}
                        format={fmtDb}
                        onChange={(v) => {
                            const next = [...gains];
                            next[i] = v;
                            set({ eqGains: next, eqOn: true });
                        }}
                    />
                ))}
            </div>
            <Slider label="Chuyển bài mượt" hint="Crossfade" value={crossfade} min={0} max={10} step={0.5} format={fmtXf} onChange={(v) => set({ crossfade: v })} />
            <p className="-mt-1 text-[11.5px] text-white/40">Bài sắp hết nhỏ dần trong khi bài kế tiếp to dần. Áp dụng giữa các file nhạc khi bài tự chuyển.</p>
        </Section>
    );
}
