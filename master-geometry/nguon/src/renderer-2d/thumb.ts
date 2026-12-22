// Ảnh xem trước kiểu sách giáo khoa cho thẻ thư viện / dự án (thuần SVG, không cần WebGL).

import { addTemplateSolid, DocDraft } from '../geometry-core/doc';
import { evaluateDoc } from '../geometry-core/evaluate';
import { emptyDoc, type ComputedMap, type GeoDoc } from '../geometry-core/types';
import type { CatalogEntry } from '../solids/catalog';
import { buildBankDoc, type BankItem } from '../problems/bank';
import { DEFAULT_CAMERA, type CameraState } from './camera';
import { drawScene } from './draw';
import { fitToPoints, scenePointsForFit } from './fit';
import { makeView } from './camera';
import { buildScene, TINTS, type DisplayOpts } from './scene';
import { svgDocument } from './svg';

const cache = new Map<string, string>();

export function entryDoc(e: CatalogEntry): GeoDoc {
    const dr = new DocDraft(emptyDoc(e.title));
    addTemplateSolid(dr, e.template, e.params);
    return dr.done();
}

export function renderDocSvg(
    doc: GeoDoc,
    computed: ComputedMap,
    o: { w: number; h: number; dark?: boolean; tint?: string | null; grid?: boolean; axes?: boolean; cam?: Partial<CameraState>; mode?: DisplayOpts['mode']; uid?: string; labelSize?: number; strokeScale?: number; thumb?: boolean; maxLabels?: number; fit?: boolean; background?: string | null; pad?: number; measures?: boolean }
): string {
    const opts: DisplayOpts = { mode: o.mode ?? 'sgk', hidden: 'dash', axes: !!o.axes, grid: !!o.grid, labels: true, measures: o.measures ?? true, dark: !!o.dark, tint: o.tint ?? null, thumb: o.thumb };
    const scene = buildScene(doc, computed, opts);
    let cam: CameraState = { ...DEFAULT_CAMERA, ...(o.cam ?? {}) };
    if (o.fit !== false) cam = fitToPoints(cam, scenePointsForFit(scene, !!o.axes), o.w, o.h, o.pad ?? 0.12);
    const view = makeView(cam, o.w, o.h);
    const list = drawScene(scene, view, { hidden: 'dash', fills: true, grid: !!o.grid, labelSize: o.labelSize ?? 15, solid: opts.mode === 'solid', maxLabels: o.maxLabels });
    return svgDocument(list, { pal: scene.pal, uid: o.uid, strokeScale: o.strokeScale, background: o.background ?? undefined });
}

/** hình xem trước đã vẽ sẵn (không vẽ mới) */
export function peekThumb(e: CatalogEntry, dark = false): string | undefined {
    return cache.get(`${e.id}:${dark ? 1 : 0}`);
}

export function thumbSvg(e: CatalogEntry, dark = false): string {
    const key = `${e.id}:${dark ? 1 : 0}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const doc = entryDoc(e);
    const { computed } = evaluateDoc(doc);
    const tint = e.tint && e.tint !== 'none' ? TINTS[e.tint] : null;
    const svg = renderDocSvg(doc, computed, { w: 320, h: 240, dark, tint, grid: e.grid, axes: e.axes, cam: { yaw: e.yaw ?? DEFAULT_CAMERA.yaw, pitch: e.pitch ?? DEFAULT_CAMERA.pitch }, uid: `t-${e.id}`, labelSize: 17, strokeScale: 1.05, thumb: true, maxLabels: 10 });
    cache.set(key, svg);
    return svg;
}

// ------------------------------------------------------------------ ngân hàng VD–VDC

/** hình xem trước của một bài VD–VDC (dựng đúng như khi mở bài, đáp số ẩn) */
export function bankThumbSvg(item: BankItem, dark = false): string {
    const key = `bank:${item.id}:${dark ? 1 : 0}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const doc = buildBankDoc(item);
    const { computed } = evaluateDoc(doc);
    const svg = renderDocSvg(doc, computed, { w: 320, h: 240, dark, cam: { yaw: item.yaw ?? DEFAULT_CAMERA.yaw, pitch: item.pitch ?? DEFAULT_CAMERA.pitch }, uid: `b-${item.id}`, labelSize: 17, strokeScale: 1.05, thumb: true, maxLabels: 12 });
    cache.set(key, svg);
    return svg;
}

export function peekBankThumb(item: BankItem, dark = false): string | undefined {
    return cache.get(`bank:${item.id}:${dark ? 1 : 0}`);
}
