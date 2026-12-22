// Tiện ích dùng chung cho các bảng Studio.

import { DocDraft } from '../../geometry-core/doc';
import type { GeoObject, Id, Kind, MeasureKind } from '../../geometry-core/types';
import { getApp } from '../../store/store';
import { measureName } from '../../tools/tools';
import { Icon } from '../icons';

export const KIND_ICON: Record<Kind, string> = {
    param: 'sliders-horizontal',
    point: 'circle-dot',
    segment: 'slash',
    line: 'slash',
    ray: 'move-right',
    vector: 'move-up-right',
    plane: 'square-dashed',
    polygon: 'triangle',
    circle: 'circle',
    sphere: 'globe',
    solid: 'box',
    curve: 'spline',
    section: 'scissors-line-dashed',
    locus: 'route',
    measure: 'ruler',
    note: 'file-text'
};

export const KIND_LABEL: Record<Kind, string> = {
    param: 'Tham số',
    point: 'Điểm',
    segment: 'Đoạn thẳng',
    line: 'Đường thẳng',
    ray: 'Tia',
    vector: 'Vectơ',
    plane: 'Mặt phẳng',
    polygon: 'Đa giác',
    circle: 'Đường tròn',
    sphere: 'Mặt cầu',
    solid: 'Khối',
    curve: 'Đường cong',
    section: 'Thiết diện',
    locus: 'Quỹ tích',
    measure: 'Phép đo',
    note: 'Ghi chú'
};

export const SWATCHES = ['#1d2a4a', '#6857d2', '#3d8bd9', '#1f9e83', '#d9890c', '#d9577a', '#8fb8de', '#7fd8bb', '#b9adfb', '#f2b8c6'];

/** tạo phép đo nhanh và chuyển sang Inspector */
export function quickMeasure(what: MeasureKind, refs: Id[], opts?: Record<string, unknown>) {
    const st = getApp();
    const dr = new DocDraft(st.doc);
    const id = dr.add('measure', { type: 'measure', what, refs, ...(opts ? { opts } : {}) }, { name: measureName(dr, what, refs) });
    st.commit(dr.done(), 'Thêm phép đo');
    st.set({ selection: [id] });
    st.setRightTab('inspector');
    const c = getApp().computed[id];
    if (c?.k === 'measure' && !c.result.ok) st.toast(c.result.reason ?? 'Không đo được', 'warn');
}

export const isAux = (o: GeoObject) => !!o.aux;

export function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
    return (
        <div className="group">
            <div className="gh">
                <b>{title}</b>
                {right}
            </div>
            {children}
        </div>
    );
}

export function Empty({ icon, title, text }: { icon: string; title: string; text: React.ReactNode }) {
    return (
        <div className="empty-state">
            <span className="swatch">
                <Icon name={icon} size={22} />
            </span>
            <b>{title}</b>
            <p>{text}</p>
        </div>
    );
}

