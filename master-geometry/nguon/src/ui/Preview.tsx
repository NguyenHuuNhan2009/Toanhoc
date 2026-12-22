// Hình xem trước trong hộp thoại (đọc đề, Smart Builder): hình kính thật, kéo để xoay được ngay tại chỗ.

import { useCallback } from 'react';
import { evaluateDoc } from '../geometry-core/evaluate';
import type { GeoDoc } from '../geometry-core/types';
import { docCategory, figureCamera, figureScene, LiveScene, type FigureOpts } from '../renderer-2d/thumb';
import { CATEGORY_HUE } from '../solids/catalog';
import { useApp } from '../store/store';
import { LiveFigure } from './LiveFigure';

/** viewKey: đổi thì về góc nhìn mặc định; giữ nguyên thì hình dựng lại vẫn ở góc người dùng vừa xoay */
export function Preview({ doc, axes = false, label, viewKey }: { doc: GeoDoc; axes?: boolean; label: string; viewKey: string }) {
    const dark = useApp((s) => s.theme === 'dark');
    const build = useCallback(
        (w: number, h: number) => {
            const small = w < 380 || h < 260;
            const o: FigureOpts = { w, h, dark, axes, grid: true, glass: true, tint: CATEGORY_HUE[docCategory(doc) ?? 'coord'], uid: 'pv', labelSize: small ? 16 : 19, strokeScale: small ? 1 : 1.15, measures: false, pad: 0.12, maxLabels: 16 };
            const scene = figureScene(doc, evaluateDoc(doc).computed, o);
            return new LiveScene(scene, figureCamera(scene, o), o);
        },
        [doc, dark, axes]
    );
    return <LiveFigure build={build} label={label} viewKey={viewKey} sway={9} period={22} />;
}
