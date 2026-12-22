// Dựng từng khung hình của video trình chiếu: hình tự dựng dần và xoay chậm (cùng kịch bản với
// trình chiếu), thẻ lời giải hiện từng phần, thanh tiến độ các cảnh. Hai khổ: ngang 16:9 và dọc 9:16.

import type { ComputedMap, GeoDoc } from '../geometry-core/types';
import { applyFrame, easeInOut, progressAt } from '../present/frame';
import { buildScript, timeline, visibleThrough, type Shot } from '../present/script';
import { makeView, type CameraState } from '../renderer-2d/camera';
import { drawScene } from '../renderer-2d/draw';
import { fitToPoints, scenePointsForFit } from '../renderer-2d/fit';
import { buildScene, type DisplayOpts, type SceneModel } from '../renderer-2d/scene';
import { cardHtml, revealAt, revealKey, summaryItems, type Reveal } from './card';
import { paintDrawList } from './paint';
import { rasterize, type Raster } from './raster';

export type Aspect = 'landscape' | 'portrait';

export interface VideoInput {
    doc: GeoDoc;
    computed: ComputedMap;
    display: DisplayOpts;
    dark: boolean;
    cam: CameraState;
}

interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}

/** bố cục theo "điểm" của khổ 720p; khung hình thật = bố cục × k */
interface Layout {
    W: number;
    H: number;
    fig: Box;
    card: Box;
    bar: Box;
    brand: { x: number; y: number };
    /** phóng chữ của thẻ (khổ dọc xem trên điện thoại nên chữ to hơn) */
    zoom: number;
}

function layoutOf(aspect: Aspect): Layout {
    if (aspect === 'portrait')
        return { W: 720, H: 1280, zoom: 1.18, brand: { x: 28, y: 64 }, fig: { x: 0, y: 84, w: 720, h: 600 }, card: { x: 24, y: 684, w: 672, h: 536 }, bar: { x: 24, y: 1242, w: 672, h: 6 } };
    return { W: 1280, H: 720, zoom: 1.12, brand: { x: 28, y: 60 }, fig: { x: 0, y: 0, w: 812, h: 684 }, card: { x: 812, y: 24, w: 444, h: 640 }, bar: { x: 28, y: 690, w: 1228, h: 6 } };
}

/** thêm thời gian giữ khung cuối (giây) */
const HOLD = 1.6;
const ORBIT = 7;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const clamp01 = (x: number) => clamp(x, 0, 1);
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

function roundRectPath(g: CanvasRenderingContext2D, b: Box, r: number) {
    const rr = Math.min(r, b.w / 2, b.h / 2);
    g.beginPath();
    g.moveTo(b.x + rr, b.y);
    g.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, rr);
    g.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, rr);
    g.arcTo(b.x, b.y + b.h, b.x, b.y, rr);
    g.arcTo(b.x, b.y, b.x + b.w, b.y, rr);
    g.closePath();
}

/** chữ giãn ký tự (không phải trình duyệt nào cũng có letterSpacing cho canvas) */
function spacedText(g: CanvasRenderingContext2D, s: string, x: number, y: number, spacing: number) {
    for (const ch of s) {
        g.fillText(ch, x, y);
        x += g.measureText(ch).width + spacing;
    }
}

function ellipsize(g: CanvasRenderingContext2D, s: string, max: number): string {
    if (g.measureText(s).width <= max) return s;
    let lo = 0,
        hi = s.length;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (g.measureText(s.slice(0, mid) + '…').width <= max) lo = mid;
        else hi = mid - 1;
    }
    return s.slice(0, lo).trimEnd() + '…';
}

export class VideoComposer {
    readonly L: Layout;
    /** hệ số điểm ảnh: 720p → 1, 1080p → 1,5 */
    readonly k: number;
    readonly shots: Shot[];
    readonly starts: number[];
    readonly total: number;
    readonly duration: number;
    private input: VideoInput;
    private opts: DisplayOpts;
    private scenes = new Map<number, SceneModel>();
    private cam0: CameraState;
    private host: HTMLDivElement;
    private probe: HTMLDivElement;
    private cur: { key: string; raster: Raster } | null = null;
    private heights = new Map<string, number>();
    private colors: Record<string, string>;
    private unit: string;

    constructor(input: VideoInput, aspect: Aspect, quality: 720 | 1080) {
        this.input = input;
        this.L = layoutOf(aspect);
        this.k = quality / 720;
        this.opts = { ...input.display, stepLimit: undefined, measures: true, labels: true, dark: input.dark };
        this.shots = buildScript(input.doc, input.computed);
        const tl = timeline(this.shots);
        this.starts = tl.starts;
        this.total = tl.total;
        this.duration = tl.total + HOLD;
        this.unit = input.doc.settings.unitSymbol;
        const full = buildScene(input.doc, input.computed, this.opts);
        const { fig } = this.L;
        const base: CameraState = { ...input.cam, pitch: clamp(input.cam.pitch, 14, 40) };
        this.cam0 = fitToPoints(base, scenePointsForFit(full, input.display.axes), fig.w, fig.h, aspect === 'portrait' ? 0.1 : 0.15);
        const css = getComputedStyle(document.documentElement);
        const v = (n: string, d: string) => css.getPropertyValue(n).trim() || d;
        this.colors = {
            text: v('--text', '#1f2a44'),
            text3: v('--text-3', '#7a86a1'),
            accent: v('--accent', '#7c6ce0'),
            line: v('--line', 'rgba(31,42,68,0.1)'),
            track: v('--line-2', 'rgba(31,42,68,0.16)'),
            surface: v('--surface', 'rgba(255,255,255,0.78)')
        };
        const mk = (cls: string) => {
            const el = document.createElement('div');
            el.className = `vcard ${cls}`;
            el.setAttribute('aria-hidden', 'true');
            el.style.width = `${this.L.card.w / this.L.zoom}px`;
            document.body.appendChild(el);
            return el;
        };
        this.host = mk('');
        this.probe = mk('probe');
    }

    get width() {
        return Math.round(this.L.W * this.k);
    }
    get height() {
        return Math.round(this.L.H * this.k);
    }

    /** nạp sẵn phông chữ cho mọi trạng thái thẻ (KaTeX nạp phông theo ký hiệu dùng tới) */
    async ready(): Promise<void> {
        const fonts = ['italic 20px KaTeX_Math', '20px KaTeX_Main', '600 16px "Be Vietnam Pro"', '700 16px "Be Vietnam Pro"', '400 16px "Be Vietnam Pro"'];
        await Promise.all(fonts.map((f) => document.fonts?.load(f).catch(() => undefined)));
        this.probe.innerHTML = this.shots.map((s) => `<div>${cardHtml(s, this.finalReveal(s), this.input.computed, this.unit)}</div>`).join('');
        void this.probe.offsetHeight;
        await document.fonts?.ready;
        await new Promise((r) => requestAnimationFrame(() => r(null)));
        this.probe.innerHTML = '';
    }

    dispose() {
        this.host.remove();
        this.probe.remove();
        this.cur = null;
    }

    private finalReveal(s: Shot): Reveal {
        return { facts: s.lines?.length ?? 0, formula: true, steps: s.stepAt?.length ?? 0, result: s.resultAt != null, verdict: s.verdictAt != null, summary: summaryItems(s, this.input.computed, this.unit).length };
    }

    private sceneFor(k: number): SceneModel {
        let s = this.scenes.get(k);
        if (!s) {
            const vis = visibleThrough(this.shots, k, this.input.doc);
            s = buildScene({ ...this.input.doc, order: this.input.doc.order.filter((id) => vis.has(id)) }, this.input.computed, this.opts);
            this.scenes.set(k, s);
        }
        return s;
    }

    /** cảnh và thời điểm trong cảnh tại giây T của video */
    at(T: number): { k: number; t: number } {
        const n = this.shots.length;
        if (!n) return { k: -1, t: 0 };
        let k = 0;
        while (k + 1 < n && T >= this.starts[k + 1]) k++;
        return { k, t: clamp(T - this.starts[k], 0, this.shots[k].dur) };
    }

    private reveal(shot: Shot, t: number): Reveal {
        const r = revealAt(shot, t, summaryItems(shot, this.input.computed, this.unit).length);
        const c = shot.measure ? this.input.computed[shot.measure] : null;
        if (!(c && c.k === 'measure' && c.result.formula)) r.formula = false;
        return r;
    }

    /** thời điểm (trong cảnh) mà trạng thái thẻ hiện tại bắt đầu, và trạng thái ngay trước đó */
    private revealStart(shot: Shot, t: number): { t0: number; prev: Reveal | null } {
        const key = revealKey(shot, this.reveal(shot, t));
        const marks = new Set<number>();
        (shot.lines ?? []).forEach((_, i) => marks.add(0.5 + i * 0.6));
        marks.add(0.9);
        for (const x of shot.stepAt ?? []) marks.add(x);
        if (shot.resultAt != null) marks.add(shot.resultAt);
        if (shot.verdictAt != null) marks.add(shot.verdictAt);
        summaryItems(shot, this.input.computed, this.unit).forEach((_, i) => marks.add(0.3 + i * 0.5));
        const sorted = [...marks].filter((m) => m <= t).sort((a, b) => b - a);
        for (const m of sorted) {
            const before = this.reveal(shot, m - 1e-6);
            if (revealKey(shot, before) !== key) return { t0: m, prev: before };
        }
        return { t0: 0, prev: null };
    }

    private html(shot: Shot, r: Reveal) {
        return cardHtml(shot, r, this.input.computed, this.unit);
    }

    /** thu nhỏ công thức quá rộng cho vừa thẻ (trình chiếu thì cuộn ngang, video thì không) */
    private fitWide(root: HTMLElement) {
        for (const el of root.querySelectorAll<HTMLElement>('.katex-display, .v-step .k-inline, .v-sum .katex, .v-verdict .k-inline')) {
            const box = (el.closest('.v-formula, .v-answer, .v-verdict, .v-step > div, .v-sum > div') as HTMLElement | null) ?? root;
            const avail = box.clientWidth - (parseFloat(getComputedStyle(box).paddingLeft) || 0) - (parseFloat(getComputedStyle(box).paddingRight) || 0);
            const inner = (el.querySelector('.katex') as HTMLElement | null) ?? el;
            const w = inner.scrollWidth;
            if (avail > 40 && w > avail) el.style.fontSize = `${Math.max(0.55, (avail - 2) / w).toFixed(3)}em`;
        }
    }

    private heightOf(shot: Shot, r: Reveal): number {
        const key = revealKey(shot, r);
        const h = this.heights.get(key);
        if (h != null) return h;
        this.probe.innerHTML = this.html(shot, r);
        this.fitWide(this.probe);
        const v = this.probe.getBoundingClientRect().height * this.L.zoom;
        this.probe.innerHTML = '';
        this.heights.set(key, v);
        return v;
    }

    private rasterFor(shot: Shot, r: Reveal): Raster {
        const key = revealKey(shot, r);
        if (this.cur?.key === key) return this.cur.raster;
        this.host.innerHTML = this.html(shot, r);
        this.fitWide(this.host);
        const r0 = rasterize(this.host, this.k * this.L.zoom);
        // kích thước theo điểm của bố cục video
        const raster = { canvas: r0.canvas, w: r0.w * this.L.zoom, h: r0.h * this.L.zoom };
        this.heights.set(key, raster.h);
        this.cur = { key, raster };
        return raster;
    }

    /** vẽ khung hình tại giây T lên g (canvas cỡ width × height) */
    draw(g: CanvasRenderingContext2D, T: number) {
        const { L, k } = this;
        const { dark } = this.input;
        g.setTransform(k, 0, 0, k, 0, 0);
        // nền như trình chiếu
        const bg = g.createRadialGradient(L.W * 0.3, L.H * 0.1, 0, L.W * 0.3, L.H * 0.1, Math.max(L.W, L.H) * 1.05);
        const stops = dark ? ['#1a2438', '#121a2b', '#0e1422'] : ['#ffffff', '#f6f8fc', '#eef3fa'];
        bg.addColorStop(0, stops[0]);
        bg.addColorStop(0.58, stops[1]);
        bg.addColorStop(1, stops[2]);
        g.fillStyle = bg;
        g.fillRect(0, 0, L.W, L.H);

        const { k: idx, t } = this.at(T);
        const shot = this.shots[idx];
        if (shot) {
            this.drawFigure(g, idx, t, T);
            this.drawCard(g, shot, t);
        }
        this.drawBrand(g);
        this.drawBar(g, idx, t);
    }

    private drawFigure(g: CanvasRenderingContext2D, idx: number, t: number, T: number) {
        const { fig } = this.L;
        const shot = this.shots[idx];
        const scene = this.sceneFor(idx);
        const frame = applyFrame(scene, progressAt(this.shots, idx, t), shot.highlights, t, {
            accent: this.input.dark ? '#ffb547' : '#f08a24',
            plane: this.input.dark ? '#4fd1a5' : '#2fae84',
            markSize: scene.bounds.R * 0.08
        });
        const cam: CameraState = { ...this.cam0, yaw: this.cam0.yaw + ORBIT * T };
        const view = makeView(cam, fig.w, fig.h);
        const list = drawScene(frame, view, { hidden: this.opts.hidden, fills: true, grid: this.opts.grid, labelSize: fig.w < 600 ? 16 : 19, solid: this.opts.mode === 'solid' });
        g.save();
        g.beginPath();
        g.rect(fig.x, fig.y, fig.w, fig.h);
        g.clip();
        g.translate(fig.x, fig.y);
        paintDrawList(g, list, frame.pal);
        g.restore();
    }

    private drawCard(g: CanvasRenderingContext2D, shot: Shot, t: number) {
        const { card } = this.L;
        const c = this.colors;
        // khung thẻ
        g.save();
        g.shadowColor = this.input.dark ? 'rgba(0,0,0,0.45)' : 'rgba(31,42,68,0.14)';
        g.shadowBlur = 36 * this.k;
        g.shadowOffsetY = 12 * this.k;
        roundRectPath(g, card, 22);
        g.fillStyle = this.input.dark ? '#161e30' : '#ffffff';
        g.fill();
        g.restore();
        roundRectPath(g, card, 22);
        g.strokeStyle = c.line;
        g.lineWidth = 1;
        g.stroke();

        const r = this.reveal(shot, t);
        const raster = this.rasterFor(shot, r);
        const { t0, prev } = this.revealStart(shot, t);
        const prevH = prev ? this.heightOf(shot, prev) : 0;
        const scrollOf = (h: number) => Math.max(0, h - card.h);
        const scroll = prev ? scrollOf(prevH) + (scrollOf(raster.h) - scrollOf(prevH)) * easeInOut(clamp01((t - t0) / 0.6)) : 0;
        const e = easeOut((t - t0) / 0.45);
        const src = raster.canvas;
        const sk = src.width / raster.w;
        const part = (y0: number, y1: number, dy: number, alpha: number) => {
            const a = Math.max(0, y0),
                b = Math.min(raster.h, y1);
            if (b <= a || alpha <= 0) return;
            g.globalAlpha = alpha;
            g.drawImage(src, 0, a * sk, src.width, (b - a) * sk, card.x, card.y + a - scroll + dy, raster.w, b - a);
            g.globalAlpha = 1;
        };
        g.save();
        roundRectPath(g, card, 22);
        g.clip();
        if (!prev) part(0, raster.h, 14 * (1 - e), e);
        else {
            part(0, prevH, 0, 1);
            part(prevH, raster.h, 10 * (1 - e), e);
        }
        if (scroll > 1) {
            // nội dung đã cuộn: chữ mờ dần ở mép trên thay vì bị cắt ngang
            const back = this.input.dark ? '22,30,48' : '255,255,255';
            const fade = g.createLinearGradient(0, card.y, 0, card.y + 46);
            fade.addColorStop(0, `rgba(${back},1)`);
            fade.addColorStop(0.35, `rgba(${back},0.92)`);
            fade.addColorStop(1, `rgba(${back},0)`);
            g.globalAlpha = Math.min(1, scroll / 24);
            g.fillStyle = fade;
            g.fillRect(card.x + 1, card.y + 1, card.w - 2, 46);
            g.globalAlpha = 1;
        }
        g.restore();
    }

    private drawBrand(g: CanvasRenderingContext2D) {
        const { brand, fig } = this.L;
        const c = this.colors;
        g.textBaseline = 'alphabetic';
        g.textAlign = 'left';
        g.fillStyle = c.text3;
        g.font = '700 12px "Be Vietnam Pro", system-ui, sans-serif';
        spacedText(g, 'MASTER GEOMETRY 3D', brand.x, brand.y - 24, 12 * 0.14);
        g.fillStyle = c.text;
        g.font = '700 19px "Be Vietnam Pro", system-ui, sans-serif';
        g.fillText(ellipsize(g, this.input.doc.name, fig.w - brand.x * 2), brand.x, brand.y);
    }

    private drawBar(g: CanvasRenderingContext2D, idx: number, t: number) {
        const { bar } = this.L;
        const c = this.colors;
        const n = this.shots.length;
        if (!n) return;
        const gap = 4;
        const totalDur = this.shots.reduce((a, s) => a + s.dur, 0);
        let x = bar.x;
        const avail = bar.w - gap * (n - 1);
        this.shots.forEach((s, i) => {
            const w = (avail * s.dur) / totalDur;
            const seg = { x, y: bar.y, w, h: bar.h };
            roundRectPath(g, seg, bar.h / 2);
            g.fillStyle = c.track;
            g.fill();
            const p = i < idx ? 1 : i === idx ? clamp01(t / s.dur) : 0;
            if (p > 0) {
                g.save();
                roundRectPath(g, seg, bar.h / 2);
                g.clip();
                if (i === idx) {
                    const gr = g.createLinearGradient(seg.x, 0, seg.x + seg.w * p, 0);
                    gr.addColorStop(0, c.accent);
                    gr.addColorStop(1, '#4fb79a');
                    g.fillStyle = gr;
                } else g.fillStyle = c.accent;
                g.fillRect(seg.x, seg.y, seg.w * p, seg.h);
                g.restore();
            }
            x += w + gap;
        });
    }
}
