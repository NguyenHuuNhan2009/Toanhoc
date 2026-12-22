// Smart Builder: dựng khối theo 6 bước có xem trước trực tiếp. Có thể mở lại để sửa khối đã tạo.

import { useMemo, useState } from 'react';
import { addTemplateSolid, DocDraft, freeSolid } from '../geometry-core/doc';
import { emptyDoc, type Id } from '../geometry-core/types';
import { thumbSvg } from '../renderer-2d/thumb';
import { CATALOG } from '../solids/catalog';
import { defaults, TEMPLATES } from '../solids/templates';
import { withLengthUnit } from '../solids/bases';
import { openDoc, setTemplateParams } from '../store/actions';
import { getApp, useApp } from '../store/store';
import { Icon } from './icons';
import { RichText } from './Katex';
import { Notation } from './Notation';
import { Modal, ModalHead } from './Overlays';
import { ParamControls } from './ParamControls';
import { Preview } from './Preview';

const STEPS = ['Loại hình', 'Đáy', 'Kích thước', 'Đỉnh, chiều cao', 'Chế độ', 'Xem lại'];
const STEP_GROUPS: string[][] = [[], ['Đáy'], ['Kích thước đáy', 'Tọa độ'], ['Đỉnh & chân đường cao', 'Chiều cao', 'Cạnh bên'], [], []];

/** một mẫu đại diện cho mỗi loại khối */
const CHOICES = (() => {
    const seen = new Set<string>();
    return CATALOG.filter((e) => {
        if (seen.has(e.template)) return false;
        seen.add(e.template);
        return true;
    });
})();

export function BuilderDialog({ onClose, editSolid }: { onClose: () => void; editSolid?: Id }) {
    const doc = useApp((s) => s.doc);
    const dark = useApp((s) => s.theme === 'dark');
    const editing = editSolid ? doc.objects[editSolid] : undefined;
    const editDef = editing?.def.type === 'template' ? editing.def : null;
    const [step, setStep] = useState(editDef ? 1 : 0);
    const [key, setKey] = useState(editDef?.key ?? 'pyramid');
    const [params, setParams] = useState<Record<string, number>>(() => (editDef ? { ...editDef.params } : { ...(CHOICES.find((c) => c.template === 'pyramid')?.params ?? {}) }));
    const [mode, setMode] = useState<'constraint' | 'free'>('constraint');
    const [unitA, setUnitA] = useState(editDef ? doc.settings.unitSymbol === 'a' : false);
    const [axes, setAxes] = useState(false);
    const T = TEMPLATES[key];
    const values = useMemo(() => ({ ...defaults(T), ...params }), [T, params]);
    const labels = T.labels(values);
    const out = useMemo(() => T.build(values), [T, values]);
    /** khối đang sửa giữ tên đỉnh riêng (M.NPQ…) khi số đỉnh không đổi */
    const own = editDef && editDef.key === key && editDef.labels.length === labels.length ? editDef : null;

    const preview = useMemo(() => {
        const dr = new DocDraft(emptyDoc());
        try {
            addTemplateSolid(dr, key, values, own ? { labels: own.labels, names: own.names } : undefined);
        } catch {
            return null;
        }
        return dr.done();
    }, [key, values, own]);

    const groupsOf = (i: number) => T.params.filter((s) => STEP_GROUPS[i].includes(s.group));
    const hasStep = (i: number) => i === 0 || i >= 4 || groupsOf(i).some((s) => !s.show || s.show(values));
    const next = (d: 1 | -1) => {
        let s = step + d;
        while (s > 0 && s < STEPS.length - 1 && !hasStep(s)) s += d;
        setStep(Math.max(editDef ? 1 : 0, Math.min(STEPS.length - 1, s)));
    };

    const create = () => {
        if (out.error) return;
        if (editSolid && editDef) {
            setTemplateParams(editSolid, values);
            const st = getApp();
            if ((st.doc.settings.unitSymbol === 'a') !== unitA) st.commit({ ...st.doc, settings: { ...st.doc.settings, unitSymbol: unitA ? 'a' : '' } }, 'Đổi đơn vị');
            st.toast('Đã cập nhật khối', 'ok');
            onClose();
            return;
        }
        const base = emptyDoc(T.name);
        base.settings.unitSymbol = unitA ? 'a' : '';
        const dr = new DocDraft(base);
        const { solid } = addTemplateSolid(dr, key, values, own ? { labels: own.labels, names: own.names } : undefined);
        let d = dr.done();
        if (mode === 'free') d = { ...freeSolid(d, solid), settings: { ...d.settings, mode: 'free' } };
        openDoc(d);
        getApp().setDisplay({ axes });
        getApp().set({ rightTab: 'props' });
        onClose();
    };

    return (
        <Modal onClose={onClose} label="Smart Builder" className="builder-modal">
            <ModalHead title={editDef ? `Sửa ${editing!.name}` : 'Smart Builder'} sub={editDef ? 'Đổi số đo, hình cập nhật ngay.' : 'Chọn khối, chỉnh số đo, hình bên cạnh đổi theo. Muốn tạo lúc nào cũng được.'} onClose={onClose} />
            <ol className="wizard-steps">
                {STEPS.map((s, i) => (
                    <li key={s} className={`${i === step ? 'on' : ''} ${i < step ? 'done' : ''} ${!hasStep(i) ? 'skip' : ''}`}>
                        <button disabled={(editDef && i === 0) || !hasStep(i)} onClick={() => setStep(i)}>
                            <span>{i < step ? <Icon name="check" size={13} /> : i + 1}</span>
                            {s}
                        </button>
                    </li>
                ))}
            </ol>
            <div className="builder-body">
                <div className="scroll-y builder-left">
                    {step === 0 && (
                        <div className="builder-choices">
                            {CHOICES.map((c) => (
                                <button
                                    key={c.template}
                                    className={`builder-choice ${key === c.template ? 'on' : ''}`}
                                    onClick={() => {
                                        setKey(c.template);
                                        setParams({ ...c.params });
                                    }}
                                >
                                    <span className="fig" dangerouslySetInnerHTML={{ __html: thumbSvg(c, dark) }} />
                                    <b>{TEMPLATES[c.template].name}</b>
                                </button>
                            ))}
                        </div>
                    )}
                    {step >= 1 && step <= 3 &&
                        (groupsOf(step).length ? (
                            <ParamControls specs={groupsOf(step)} values={values} labels={own?.labels} onChange={(k, v) => setParams((p) => ({ ...p, [k]: v }))} />
                        ) : (
                            <p className="hint">Hình này không có gì để chọn ở bước này.</p>
                        ))}
                    {step === 4 && (
                        <>
                            {!editDef && (
                                <div className="group">
                                    <div className="gh">
                                        <b>Chế độ dựng</b>
                                    </div>
                                    <label className="radio-row">
                                        <input type="radio" checked={mode === 'constraint'} onChange={() => setMode('constraint')} />
                                        <span>
                                            <b>Theo dữ kiện.</b> Giữ mọi ràng buộc: đều, vuông góc, song song… Kéo đỉnh là đổi số đo.
                                        </span>
                                    </label>
                                    <label className="radio-row">
                                        <input type="radio" checked={mode === 'free'} onChange={() => setMode('free')} />
                                        <span>
                                            <b>Tự do.</b> Đỉnh kéo tùy ý, ràng buộc không được giữ. Giả thiết nào bị phá vỡ sẽ có cảnh báo.
                                        </span>
                                    </label>
                                </div>
                            )}
                            <div className="group">
                                <div className="gh">
                                    <b>Hiển thị</b>
                                </div>
                                <label className="radio-row">
                                    <input type="checkbox" checked={unitA} onChange={(e) => setUnitA(e.target.checked)} />
                                    <span>
                                        Kết quả theo chữ <b>a</b> (1 đơn vị = a, diện tích theo a², thể tích theo a³)
                                    </span>
                                </label>
                                {!editDef && (
                                    <label className="radio-row">
                                        <input type="checkbox" checked={axes} onChange={(e) => setAxes(e.target.checked)} />
                                        <span>Hiện trục tọa độ Oxyz</span>
                                    </label>
                                )}
                            </div>
                        </>
                    )}
                    {step === 5 && (
                        <div className="group">
                            <div className="gh">
                                <b>Giả thiết sẽ được bảo toàn</b>
                            </div>
                            <p className="desc">
                                <RichText text={withLengthUnit(unitA ? 'a' : '', () => T.describe(values, own?.labels ?? labels, own?.names))} />
                            </p>
                            {withLengthUnit(unitA ? 'a' : '', () => T.facts(values, own?.labels ?? labels, own?.names)).map((f, i) => (
                                <div className="fact" key={i}>
                                    <Icon className="ic ok" name="circle-check" size={17} />
                                    <RichText text={f.text} />
                                </div>
                            ))}
                        </div>
                    )}
                    {out.error && (
                        <div className="fact">
                            <Icon className="ic err" name="triangle-alert" size={17} />
                            <span style={{ color: 'var(--err)' }}>{out.error}</span>
                        </div>
                    )}
                </div>
                <div className="builder-preview">
                    {preview && <Preview doc={preview} axes={axes} label={`${T.name}: hình xem trước, kéo để xoay`} viewKey={key} />}
                    <b className="bp-name">
                        <Notation text={T.name} />
                    </b>
                </div>
            </div>
            <div className="actions">
                {step > (editDef ? 1 : 0) && (
                    <button className="btn ghost" onClick={() => next(-1)}>
                        <Icon name="chevron-left" size={16} /> Quay lại
                    </button>
                )}
                <div style={{ flex: 1 }} />
                {step < STEPS.length - 1 ? (
                    <>
                        <button className="btn" onClick={create} disabled={!!out.error}>
                            {editDef ? 'Cập nhật ngay' : 'Tạo ngay'}
                        </button>
                        <button className="btn primary" onClick={() => next(1)}>
                            Tiếp <Icon name="chevron-right" size={16} />
                        </button>
                    </>
                ) : (
                    <button className="btn primary big-btn" onClick={create} disabled={!!out.error}>
                        <Icon name="check" size={17} /> {editDef ? 'Cập nhật khối' : 'Tạo hình'}
                    </button>
                )}
            </div>
        </Modal>
    );
}
