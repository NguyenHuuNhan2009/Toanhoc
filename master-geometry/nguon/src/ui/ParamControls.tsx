// Điều khiển tham số của mẫu khối: thanh trượt + ô số, lựa chọn, nhóm theo chủ đề.

import { useEffect, useState } from 'react';
import { paramLabel, paramOptions, type ParamSpec } from '../solids/templates';

const fmt = (x: number) => (Math.round(x * 1000) / 1000).toString();

export function NumField({ value, onChange, min, max, className }: { value: number; onChange: (v: number) => void; min?: number; max?: number; className?: string }) {
    const [text, setText] = useState(fmt(value));
    const [focus, setFocus] = useState(false);
    useEffect(() => {
        if (!focus) setText(fmt(value));
    }, [value, focus]);
    const commit = () => {
        const v = Number(text.replace(',', '.'));
        if (Number.isFinite(v)) onChange(min != null && max != null ? Math.max(min, Math.min(max, v)) : v);
        else setText(fmt(value));
    };
    return (
        <input
            className={`input num ${className ?? ''}`}
            inputMode="decimal"
            value={text}
            onFocus={() => setFocus(true)}
            onBlur={() => {
                setFocus(false);
                commit();
            }}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
                if (e.key === 'Enter') {
                    commit();
                    (e.target as HTMLInputElement).blur();
                }
                if (e.key === 'Escape') {
                    setText(fmt(value));
                    (e.target as HTMLInputElement).blur();
                }
                e.stopPropagation();
            }}
        />
    );
}

export function Slider({ label, value, min, max, step, onChange, unit, hint }: { label: React.ReactNode; value: number; min: number; max: number; step: number; onChange: (v: number, final: boolean) => void; unit?: string; hint?: string }) {
    const p = Math.max(0, Math.min(100, ((value - min) / (max - min || 1)) * 100));
    return (
        <div className="param" title={hint}>
            <label>
                {label}
                {unit ? <span className="muted"> ({unit})</span> : null}
            </label>
            <NumField value={value} onChange={(v) => onChange(v, true)} />
            <input type="range" min={min} max={max} step={step} value={Math.max(min, Math.min(max, value))} style={{ ['--p' as string]: `${p}%` }} onChange={(e) => onChange(Number(e.target.value), false)} onPointerUp={(e) => onChange(Number((e.target as HTMLInputElement).value), true)} aria-label={typeof label === 'string' ? label : undefined} />
        </div>
    );
}

/** labels: tên thật của các đỉnh, để gọi "Cạnh MN" thay vì "Cạnh AB" */
export function ParamControls({ specs, values, onChange, compact, labels }: { specs: ParamSpec[]; values: Record<string, number>; onChange: (key: string, v: number, final: boolean) => void; compact?: boolean; labels?: string[] }) {
    const visible = specs.filter((s) => !s.show || s.show(values));
    const groups: { name: string; items: ParamSpec[] }[] = [];
    for (const s of visible) {
        const g = groups.find((x) => x.name === s.group);
        if (g) g.items.push(s);
        else groups.push({ name: s.group, items: [s] });
    }
    return (
        <>
            {groups.map((g) => (
                <div className="group" key={g.name} style={compact ? { margin: '6px 0' } : undefined}>
                    <div className="gh">
                        <b>{g.name}</b>
                    </div>
                    {g.items.map((s) => {
                        const v = values[s.key] ?? s.def;
                        const label = paramLabel(s, values, labels);
                        if (s.kind === 'choice')
                            return (
                                <div className="param" key={s.key} style={{ gridTemplateColumns: '1fr' }}>
                                    <label>{label}</label>
                                    <select className="input" value={v} onChange={(e) => onChange(s.key, Number(e.target.value), true)}>
                                        {paramOptions(s, values, labels).map((o) => (
                                            <option key={o.value} value={o.value}>
                                                {o.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            );
                        return <Slider key={s.key} label={label} value={v} min={s.min} max={s.max} step={s.step} unit={s.kind === 'deg' ? '°' : undefined} onChange={(x, final) => onChange(s.key, s.kind === 'int' ? Math.round(x) : x, final)} />;
                    })}
                </div>
            ))}
        </>
    );
}
