// Ảnh xem trước kiểu sách giáo khoa cho thẻ thư viện / dự án (thuần SVG, không cần WebGL).
// Khối được tô như kính màu (mỗi nhóm hình một màu) và đổ bóng màu xuống sàn; nét vẽ vẫn là nét sách giáo khoa.

import { addTemplateSolid, DocDraft } from '../geometry-core/doc';
import { evaluateDoc } from '../geometry-core/evaluate';
import { emptyDoc, type ComputedMap, type GeoDoc } from '../geometry-core/types';
import { CATALOG, CATEGORY_HUE, type CatalogCategory, type CatalogEntry } from '../solids/catalog';
import { buildBankDoc, type BankItem } from '../problems/bank';
import { DEFAULT_CAMERA, makeView, type CameraState, type View } from './camera';
import { drawScene, type DrawList, type Pt } from './draw';
import { fitToPoints, NO_INSETS, scenePointsForFit, type Insets } from './fit';
import { buildScene, type DisplayOpts, type SceneModel } from './scene';
import { labelWidth, svgDocument } from './svg';

const cache = new Map<string, string>();

export function entryDoc(e: CatalogEntry): GeoDoc {
    const dr = new DocDraft(emptyDoc(e.title));
    addTemplateSolid(dr, e.template, e.params);
    return dr.done();
}

export interface FigureOpts {
    w: number;
    h: number;
    dark?: boolean;
    tint?: string | null;
    grid?: boolean;
    axes?: boolean;
    cam?: Partial<CameraState>;
    mode?: DisplayOpts['mode'];
    uid?: string;
    labelSize?: number;
    strokeScale?: number;
    thumb?: boolean;
    maxLabels?: number;
    fit?: boolean;
    background?: string | null;
    pad?: number;
    measures?: boolean;
    /** tô như kính màu và đổ bóng xuống sàn */
    glass?: boolean;
    shadow?: boolean | 'faces';
    shadowBlur?: number;
    /** phần khung dành cho chữ hoặc bóng, hình không căn vào đó */
    inset?: Partial<Insets>;
}

/** cảnh của một hình, dùng lại được cho nhiều góc nhìn (hình tự xoay ở thẻ và trang đầu) */
export function figureScene(doc: GeoDoc, computed: ComputedMap, o: FigureOpts): SceneModel {
    return buildScene(doc, computed, { mode: o.mode ?? 'sgk', hidden: 'dash', axes: !!o.axes, grid: !!o.grid, labels: true, measures: o.measures ?? true, dark: !!o.dark, tint: o.tint ?? null, thumb: o.thumb });
}

export function figureCamera(scene: SceneModel, o: FigureOpts): CameraState {
    const cam: CameraState = { ...DEFAULT_CAMERA, ...(o.cam ?? {}) };
    return o.fit === false ? cam : fitToPoints(cam, scenePointsForFit(scene, !!o.axes), o.w, o.h, o.pad ?? 0.12, { ...NO_INSETS, ...o.inset });
}

function figureList(scene: SceneModel, view: View, o: FigureOpts): DrawList {
    return drawScene(scene, view, {
        hidden: 'dash',
        fills: true,
        grid: !!o.grid,
        labelSize: o.labelSize ?? 15,
        solid: o.mode === 'solid',
        maxLabels: o.maxLabels,
        ...(o.glass ? { glass: o.dark ? ('dark' as const) : ('light' as const), shadow: o.shadow ?? true } : {})
    });
}

const listSvg = (list: DrawList, scene: SceneModel, o: FigureOpts) => svgDocument(list, { pal: scene.pal, uid: o.uid, strokeScale: o.strokeScale, background: o.background ?? undefined, shadowBlur: o.shadowBlur });

export function figureSvg(scene: SceneModel, cam: CameraState, o: FigureOpts): string {
    return listSvg(figureList(scene, makeView(cam, o.w, o.h), o), scene, o);
}

/** Vẽ liên tiếp nhiều góc nhìn của một hình (hình đang xoay). Chỗ đặt nhãn được chọn lại ở từng góc nhìn,
 *  nên cho nhãn trượt dần sang chỗ mới thay vì nhảy. */
export class LiveScene {
    private off = new Map<string, Pt>();
    constructor(
        readonly scene: SceneModel,
        public cam: CameraState,
        public o: FigureOpts
    ) {}

    /** dt: số mili giây từ khung trước (0 = đặt nhãn đúng chỗ ngay).
     *  split: tách sàn (lưới) và bóng thành hai lớp riêng để làm mờ, làm nhoè bằng CSS (nhẹ hơn bộ lọc SVG) */
    frame(dt: number, split = false): { floor: string; shadow: string; main: string } {
        const { scene, cam, o } = this;
        const view = makeView(cam, o.w, o.h);
        const list = figureList(scene, view, o);
        const k = dt > 0 ? 1 - Math.exp(-dt / 160) : 1;
        const anchors = new Map<string, Pt>();
        for (const d of list.dots) anchors.set(`p:${d.id}`, d.at);
        for (const t of scene.texts) anchors.set(`t:${t.id}`, view.project(t.at).slice(0, 2) as Pt);
        // tên điểm xếp trước số đo trong danh sách nhãn; số đo đang trượt mà gặp một tên thì nhảy qua, không đè lên
        const names: [Pt, number, number][] = [];
        for (const l of list.labels) {
            const key = `${l.role === 'point' ? 'p' : 't'}:${l.id}`;
            const a = anchors.get(key);
            if (!a) continue;
            const want: Pt = [l.at[0] - a[0], l.at[1] - a[1]];
            const was = this.off.get(key) ?? want;
            const hw = (labelWidth(l) * l.size) / 2 + 3,
                hh = l.size * 0.58;
            let now = want;
            for (let u = k; u < 1; u += 0.06) {
                now = [was[0] + (want[0] - was[0]) * u, was[1] + (want[1] - was[1]) * u];
                const [x, y] = [a[0] + now[0], a[1] + now[1]];
                if (l.role === 'point' || !names.some(([q, w, h]) => Math.abs(q[0] - x) < w + hw && Math.abs(q[1] - y) < h + hh)) break;
                now = want;
            }
            this.off.set(key, now);
            l.at = [a[0] + now[0], a[1] + now[1]];
            if (l.role === 'point') names.push([l.at, hw, hh]);
        }
        let shadow = '',
            floor = '';
        if (split) {
            const layer = (body: string) => `<svg viewBox="0 0 ${o.w} ${o.h}" width="${o.w}" height="${o.h}">${body}</svg>`;
            const at = (ps: Pt[]) => ps.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
            shadow = layer((list.shadows ?? []).map((s) => `<polygon points="${at(s.pts)}" fill="${s.color}" fill-opacity="${s.opacity}"/>`).join(''));
            floor = layer(list.grid.map((g) => `<polyline points="${at(g.pts)}" fill="none" stroke="${g.color}" stroke-width="${g.width * 1.3}"/>`).join(''));
            list.shadows = undefined;
            list.grid = [];
        }
        return { floor, shadow, main: listSvg(list, scene, o) };
    }
}

export function renderDocSvg(doc: GeoDoc, computed: ComputedMap, o: FigureOpts): string {
    const scene = figureScene(doc, computed, o);
    return figureSvg(scene, figureCamera(scene, o), o);
}

/** cách vẽ chung của mọi thẻ hình */
const cardOpts = (dark: boolean): FigureOpts => ({ w: 320, h: 248, dark, labelSize: 17, strokeScale: 1.05, thumb: true, glass: true, pad: 0.12, shadowBlur: 6, inset: { top: 12 } });

function entryFigure(e: CatalogEntry, dark: boolean): LiveScene {
    const doc = entryDoc(e);
    const o: FigureOpts = { ...cardOpts(dark), tint: CATEGORY_HUE[e.category], grid: e.grid, axes: e.axes, cam: { yaw: e.yaw ?? DEFAULT_CAMERA.yaw, pitch: e.pitch ?? DEFAULT_CAMERA.pitch }, uid: `t-${e.id}`, maxLabels: 10 };
    const scene = figureScene(doc, evaluateDoc(doc).computed, o);
    return new LiveScene(scene, figureCamera(scene, o), o);
}

/** nhóm hình của khối chính trong dự án (để tô cùng màu với thư viện) */
export function docCategory(doc: GeoDoc): CatalogCategory | null {
    for (const id of doc.order) {
        const def = doc.objects[id]?.def;
        if (def?.type !== 'template') continue;
        const key = def.key;
        return CATALOG.find((e) => e.template === key)?.category ?? null;
    }
    return null;
}

const bankCats = new Map<string, CatalogCategory>();
/** nhóm hình của một bài VD–VDC */
export function bankCategory(item: BankItem): CatalogCategory {
    let c = bankCats.get(item.id);
    if (!c) bankCats.set(item.id, (c = docCategory(buildBankDoc(item)) ?? 'coord'));
    return c;
}

function bankFigure(item: BankItem, dark: boolean): LiveScene {
    const doc = buildBankDoc(item);
    const o: FigureOpts = { ...cardOpts(dark), tint: CATEGORY_HUE[bankCategory(item)], cam: { yaw: item.yaw ?? DEFAULT_CAMERA.yaw, pitch: item.pitch ?? DEFAULT_CAMERA.pitch }, uid: `b-${item.id}`, maxLabels: 12 };
    const scene = figureScene(doc, evaluateDoc(doc).computed, o);
    return new LiveScene(scene, figureCamera(scene, o), o);
}

const isBank = (x: CatalogEntry | BankItem): x is BankItem => 'statement' in x;
const keyOf = (x: CatalogEntry | BankItem, dark: boolean) => `${isBank(x) ? 'bank' : 'lib'}:${x.id}:${dark ? 1 : 0}`;

/** dựng cảnh của thẻ (thư viện hoặc bài VD–VDC, đáp số ẩn) để xoay */
export function cardFigure(x: CatalogEntry | BankItem, dark = false): LiveScene {
    return isBank(x) ? bankFigure(x, dark) : entryFigure(x, dark);
}

/** hình xem trước đã vẽ sẵn (không vẽ mới) */
export function peekThumb(x: CatalogEntry | BankItem, dark = false): string | undefined {
    return cache.get(keyOf(x, dark));
}

export function thumbSvg(x: CatalogEntry | BankItem, dark = false): string {
    const key = keyOf(x, dark);
    const hit = cache.get(key);
    if (hit) return hit;
    const svg = cardFigure(x, dark).frame(0).main;
    cache.set(key, svg);
    return svg;
}

/** hình xem trước của một dự án, vẽ sẵn cho cả giao diện sáng và tối, theo góc nhìn đang dùng */
export function projectThumbs(doc: GeoDoc, computed: ComputedMap, uid: string, cam: Partial<CameraState>): { thumb: string; thumbDark: string; cat?: CatalogCategory } {
    const cat = docCategory(doc) ?? undefined;
    const draw = (dark: boolean) => renderDocSvg(doc, computed, { ...cardOpts(dark), tint: CATEGORY_HUE[cat ?? 'coord'], cam, uid: `p-${uid}${dark ? 'd' : ''}`, maxLabels: 12 });
    return { thumb: draw(false), thumbDark: draw(true), cat };
}
