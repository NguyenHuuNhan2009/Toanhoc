// Khung nhìn 3D: bóng dưới sàn, lớp WebGL (mặt khối, khối tròn, lưới), lớp SVG (cạnh thấy/khuất, điểm, nhãn, ký hiệu)
// dùng chung một camera. Hình tràn cả cửa sổ; tâm nhìn và độ phóng tính theo vùng .vp-frame không bị bảng kính che.
// Xoay / di chuyển / phóng to, chọn, công cụ dựng, kéo điểm có ràng buộc.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { add, dot, scale, sub, type V3 } from '../../geometry-core/vec3';
import { relationOf, CERTAINTY_TEXT } from '../../relations/relations';
import { makeView, type CameraState, type Frame, type View } from '../../renderer-2d/camera';
import { drawScene, type DrawList, type DrawOpts } from '../../renderer-2d/draw';
import { fitToPoints, scenePointsForFit } from '../../renderer-2d/fit';
import { buildScene } from '../../renderer-2d/scene';
import { svgDocument, svgInner } from '../../renderer-2d/svg';
import { ThreeLayer } from '../../renderer-3d/threeLayer';
import { activeTool, beginDrag, currentPrompt, dragTo, finishMulti, toolClick, type DragState } from '../../store/actions';
import { getApp, useApp } from '../../store/store';
import { Icon } from '../icons';
import { Notation } from '../Notation';

export interface ViewportApi {
    png(scale?: number): Promise<Blob | null>;
    svg(): string;
}
export const viewportApi: { current: ViewportApi | null } = { current: null };

type Ptr = {
    mode: 'none' | 'maybe' | 'maybe-drag' | 'orbit' | 'pan' | 'drag' | 'pinch';
    x: number;
    y: number;
    sx: number;
    sy: number;
    id: string | null;
    ds: DragState | null;
    moved: boolean;
    pinch?: { d: number; cx: number; cy: number };
};

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const PHONE = 860;
const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** phóng k lần quanh điểm ảnh (x, y) */
function zoomAt(k: number, x: number, y: number, v: View) {
    const { cam, frame: f } = v;
    const p: V3 = add(cam.target, add(scale(v.r, (x - f.x - f.w / 2) / v.s), scale(v.u, -(y - f.y - f.h / 2) / v.s)));
    const dist = clamp(cam.dist * k, 0.4, 600);
    getApp().setCam({ dist, target: add(p, scale(sub(cam.target, p), dist / cam.dist)) });
}

/** khung vẽ (cả cửa sổ) và vùng nhìn (phần không bị bảng che) */
interface Layout {
    w: number;
    h: number;
    frame: Frame;
}
const FIELDS = ['x', 'y', 'w', 'h'] as const;

/** vùng nhìn trượt êm sang chỗ mới khi mở, đóng bảng; đổi cỡ cửa sổ hoặc vừa vào phòng dựng thì theo ngay */
function useGlide(goal: Layout): Frame {
    const [shown, setShown] = useState(goal.frame);
    const R = useRef({ win: '', born: 0, at: goal.frame });
    useLayoutEffect(() => {
        const M = R.current;
        const put = (f: Frame) => {
            M.at = f;
            setShown(f);
        };
        const win = `${goal.w}x${goal.h}`;
        const from = M.at,
            to = goal.frame;
        if (win !== M.win && goal.w) {
            M.born ||= performance.now();
            M.win = win;
            put(to);
            return;
        }
        if (FIELDS.every((k) => Math.abs(from[k] - to[k]) < 0.5)) return;
        if (calm() || performance.now() - M.born < 500) {
            put(to);
            return;
        }
        const t0 = performance.now();
        let raf = 0;
        const tick = (t: number) => {
            const p = clamp((t - t0) / 280, 0, 1);
            const k = 1 - Math.pow(1 - p, 3);
            put({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, w: from.w + (to.w - from.w) * k, h: from.h + (to.h - from.h) * k });
            if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [goal]);
    return shown;
}

/** bóng của khối trên sàn: một lớp SVG nhỏ vừa khít bóng, làm nhoè bằng CSS */
function paintShadows(el: SVGSVGElement, list: DrawList) {
    const all = (list.shadows ?? []).filter((s) => s.pts.length > 2);
    if (!all.length) {
        el.style.display = 'none';
        return;
    }
    const M = 60;
    let x0 = Infinity,
        y0 = Infinity,
        x1 = -Infinity,
        y1 = -Infinity;
    for (const s of all)
        for (const [x, y] of s.pts) {
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
        }
    x0 = Math.floor(Math.max(x0 - M, -M));
    y0 = Math.floor(Math.max(y0 - M, -M));
    const w = Math.max(1, Math.ceil(Math.min(x1 + M, list.w + M) - x0)),
        h = Math.max(1, Math.ceil(Math.min(y1 + M, list.h + M) - y0));
    el.style.display = '';
    el.style.transform = `translate(${x0}px, ${y0}px)`;
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.setAttribute('viewBox', `${x0} ${y0} ${w} ${h}`);
    el.innerHTML = all.map((s) => `<polygon points="${s.pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="${s.color}" fill-opacity="${s.opacity}"/>`).join('');
}

export function Viewport() {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const display = useApp((s) => s.display);
    const dark = useApp((s) => s.theme === 'dark');
    const selection = useApp((s) => s.selection);
    const picks = useApp((s) => s.picks);
    const hover = useApp((s) => s.hover);
    const cam = useApp((s) => s.cam);
    const fitTick = useApp((s) => s.fitTick);
    const quality = useApp((s) => s.quality);
    const tool = useApp((s) => s.tool);
    const relationResult = useApp((s) => s.relationResult);

    const wrap = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const shadowRef = useRef<SVGSVGElement>(null);
    const frameRef = useRef<HTMLDivElement>(null);
    const three = useRef<ThreeLayer | null>(null);
    const [gl, setGl] = useState(true);
    const [size, setSize] = useState<Layout>({ w: 0, h: 0, frame: { x: 0, y: 0, w: 1, h: 1 } });
    const frame = useGlide(size);
    const [dragging, setDragging] = useState<string | null>(null);
    const [orbiting, setOrbiting] = useState(false);
    const ptr = useRef<Ptr>({ mode: 'none', x: 0, y: 0, sx: 0, sy: 0, id: null, ds: null, moved: false });
    const pointers = useRef(new Map<number, { x: number; y: number }>());

    // ---- kích thước khung vẽ và vùng nhìn
    useLayoutEffect(() => {
        const el = wrap.current!,
            fr = frameRef.current!;
        const read = () => {
            const a = el.getBoundingClientRect(),
                b = fr.getBoundingClientRect();
            setSize({ w: Math.round(a.width), h: Math.round(a.height), frame: { x: b.left - a.left, y: b.top - a.top, w: Math.max(80, b.width), h: Math.max(80, b.height) } });
        };
        const ro = new ResizeObserver(read);
        ro.observe(el);
        ro.observe(fr);
        return () => ro.disconnect();
    }, []);

    // ---- WebGL (tạo trong hiệu ứng bố cục để lượt cập nhật & vẽ đầu tiên đã có lớp 3D)
    const [glGen, setGlGen] = useState(0);
    useLayoutEffect(() => {
        try {
            three.current = new ThreeLayer(canvas.current!, quality);
            setGl(true);
            setGlGen((g) => g + 1);
        } catch {
            three.current = null;
            setGl(false);
            getApp().set({ webgl: false });
        }
        return () => {
            three.current?.dispose();
            three.current = null;
        };
    }, [quality]);

    const selSet = useMemo(() => new Set([...selection, ...picks]), [selection, picks]);
    const scene = useMemo(() => buildScene(doc, computed, { ...display, dark }, selSet), [doc, computed, display, dark, selSet]);

    // cập nhật lớp WebGL trước lượt vẽ bên dưới (hiệu ứng bố cục chạy theo thứ tự khai báo)
    useLayoutEffect(() => {
        three.current?.update(scene, { mode: display.mode, dark, grid: display.grid });
    }, [scene, display.mode, display.grid, dark, glGen]);

    useLayoutEffect(() => {
        if (size.w && three.current) three.current.setSize(size.w, size.h, window.devicePixelRatio || 1);
    }, [size.w, size.h, glGen]);

    // ---- căn khung khi được yêu cầu
    const lastFit = useRef(-1);
    const fitAnim = useRef<number | null>(null);
    /** camera của lần căn khung gần nhất, và cửa sổ lúc đó */
    const fitted = useRef<{ cam: CameraState; win: string } | null>(null);
    // vùng nhìn đổi (mở bảng, đổi cỡ cửa sổ): căn lại, trừ khi người dùng đã tự phóng to hoặc dời hình
    useEffect(() => {
        const F = fitted.current;
        if (!F || !size.w) return;
        const c = getApp().cam;
        const same = Math.abs(c.dist - F.cam.dist) < 1e-9 && c.target.every((x, i) => Math.abs(x - F.cam.target[i]) < 1e-9);
        if (same || fitAnim.current != null || window.innerWidth <= PHONE) getApp().requestFit();
    }, [size]);
    useEffect(() => {
        if (!size.w || lastFit.current === fitTick) return;
        lastFit.current = fitTick;
        const st = getApp();
        const from = st.cam;
        const to = fitToPoints(from, scenePointsForFit(scene, display.axes), size.frame.w, size.frame.h, size.w < 600 ? 0.12 : 0.11);
        const win = `${size.w}x${size.h}`;
        const jump = fitted.current?.win !== win || calm();
        fitted.current = { cam: to, win };
        if (fitAnim.current) cancelAnimationFrame(fitAnim.current);
        if (jump) {
            fitAnim.current = null;
            st.setCam(to);
            return;
        }
        // chuyển cảnh mượt khi căn khung lại
        const t0 = performance.now();
        const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
        const tick = (t: number) => {
            const k0 = clamp((t - t0) / 340, 0, 1);
            const k = 1 - Math.pow(1 - k0, 3);
            getApp().setCam({
                yaw: lerp(from.yaw, to.yaw, k),
                pitch: lerp(from.pitch, to.pitch, k),
                dist: lerp(from.dist, to.dist, k),
                target: [lerp(from.target[0], to.target[0], k), lerp(from.target[1], to.target[1], k), lerp(from.target[2], to.target[2], k)]
            });
            fitAnim.current = k0 < 1 ? requestAnimationFrame(tick) : null;
        };
        fitAnim.current = requestAnimationFrame(tick);
    }, [fitTick, size, scene, display.axes]);

    // ---- vẽ
    const fancy = display.mode === 'glass' && quality !== 'low';
    const drawOpts = useMemo<DrawOpts>(
        () => ({
            hidden: display.hidden,
            fills: !gl,
            grid: !gl && display.grid,
            labelSize: size.w < 600 ? 16 : 18,
            solid: display.mode === 'solid',
            shadow: fancy,
            ...(display.mode === 'glass' ? { glass: dark ? ('dark' as const) : ('light' as const) } : {})
        }),
        [display.hidden, display.grid, display.mode, gl, size.w, fancy, dark]
    );
    const viewOf = (c: CameraState) => makeView(c, size.w, size.h, frame);
    const zoomBy = (k: number) => zoomAt(k, frame.x + frame.w / 2, frame.y + frame.h / 2, viewOf(getApp().cam));
    useLayoutEffect(() => {
        if (!size.w || !svgRef.current) return;
        const view = viewOf(cam);
        three.current?.render(view);
        const list = drawScene(scene, view, drawOpts);
        if (shadowRef.current) paintShadows(shadowRef.current, list);
        list.shadows = undefined;
        const { defs, body } = svgInner(list, { pal: scene.pal, interactive: true, hover, uid: 'vp', dragging });
        svgRef.current.innerHTML = `<defs>${defs}</defs>${body}`;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scene, cam, size.w, size.h, frame, hover, drawOpts, dragging, glGen]);

    // ---- xuất ảnh: đúng phần hình trong vùng nhìn, không có các bảng nổi
    useEffect(() => {
        const { w, h } = size.frame;
        const full = (view: View) => drawScene(scene, view, { ...drawOpts, fills: true, grid: display.grid });
        viewportApi.current = {
            svg: () => svgDocument(full(makeView(getApp().cam, w, h)), { pal: scene.pal, background: scene.pal.paper, title: getApp().doc.name, uid: 'xuat', shadowBlur: 13 }),
            png: async (k = 2) => {
                const view = makeView(getApp().cam, w, h);
                const c = document.createElement('canvas');
                c.width = Math.round(w * k);
                c.height = Math.round(h * k);
                const g = c.getContext('2d')!;
                g.fillStyle = scene.pal.paper;
                g.fillRect(0, 0, c.width, c.height);
                const paint = async (list: DrawList) => {
                    const img = new Image();
                    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgDocument(list, { pal: scene.pal, uid: 'anh', shadowBlur: 13 }))}`;
                    await img.decode();
                    g.drawImage(img, 0, 0, c.width, c.height);
                };
                const T = three.current;
                if (!T || !canvas.current) await paint(full(view));
                else {
                    const list = drawScene(scene, view, drawOpts);
                    await paint({ ...list, strokes: [], arrows: [], marks: [], dots: [], labels: [] });
                    // vẽ riêng một lượt đúng cỡ ảnh cho nét, rồi trả khung nhìn về như cũ
                    T.setSize(w, h, k);
                    T.render(view);
                    g.drawImage(canvas.current, 0, 0, c.width, c.height);
                    T.setSize(size.w, size.h, window.devicePixelRatio || 1);
                    T.render(viewOf(getApp().cam));
                    await paint({ ...list, shadows: undefined });
                }
                return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
            }
        };
        return () => {
            viewportApi.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scene, size, drawOpts, display.grid]);

    // ---- bánh xe chuột (không thụ động để chặn cuộn trang)
    useEffect(() => {
        const el = wrap.current!;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const r = el.getBoundingClientRect();
            const k = Math.exp(clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.01 : 0.0022));
            zoomAt(k, e.clientX - r.left, e.clientY - r.top, viewOf(getApp().cam));
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [size.w, size.h, frame]);

    const local = (e: { clientX: number; clientY: number }) => {
        const r = wrap.current!.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const targetOf = (el: EventTarget | null): { id: string | null; drag: boolean } => {
        const t = (el as Element | null)?.closest?.('[data-id]');
        if (!t) return { id: null, drag: false };
        return { id: t.getAttribute('data-id'), drag: t.classList.contains('drag') };
    };

    const onPointerDown = (e: React.PointerEvent) => {
        if ((e.target as Element).closest('.vp-ui')) return;
        wrap.current!.setPointerCapture(e.pointerId);
        const p = local(e);
        pointers.current.set(e.pointerId, p);
        const P = ptr.current;
        if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()];
            P.mode = 'pinch';
            P.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
            setDragging(null);
            return;
        }
        const t = targetOf(e.target);
        P.x = P.sx = p.x;
        P.y = P.sy = p.y;
        P.id = t.id;
        P.moved = false;
        P.ds = null;
        if (e.button === 2 || e.button === 1) P.mode = 'pan';
        else if (t.drag && getApp().tool === 'select') P.mode = 'maybe-drag';
        else if (e.shiftKey && !t.id) P.mode = 'pan';
        else P.mode = 'maybe';
    };

    const onPointerMove = (e: React.PointerEvent) => {
        const p = local(e);
        const P = ptr.current;
        if (P.mode === 'none') {
            if (e.pointerType === 'mouse') getApp().setHover(targetOf(e.target).id);
            return;
        }
        if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, p);
        const st = getApp();
        if (P.mode === 'pinch' && P.pinch && pointers.current.size >= 2) {
            const [a, b] = [...pointers.current.values()];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            const cx = (a.x + b.x) / 2,
                cy = (a.y + b.y) / 2;
            if (d > 10 && P.pinch.d > 10) zoomAt(P.pinch.d / d, cx, cy, viewOf(getApp().cam));
            const v = viewOf(getApp().cam);
            const dx = cx - P.pinch.cx,
                dy = cy - P.pinch.cy;
            st.setCam({ target: add(getApp().cam.target, add(scale(v.r, -dx / v.s), scale(v.u, dy / v.s))) });
            P.pinch = { d, cx, cy };
            return;
        }
        const dx = p.x - P.x,
            dy = p.y - P.y;
        if (!P.moved && Math.hypot(p.x - P.sx, p.y - P.sy) < 4) return;
        if (!P.moved) {
            P.moved = true;
            if (P.mode === 'maybe-drag' && P.id) {
                const ds = beginDrag(P.id);
                if (ds) {
                    P.ds = ds;
                    P.mode = 'drag';
                    setDragging(P.id);
                } else P.mode = 'none';
            } else if (P.mode === 'maybe') {
                P.mode = 'orbit';
                setOrbiting(true);
            }
        }
        P.x = p.x;
        P.y = p.y;
        if (P.mode === 'orbit') {
            const c = st.cam;
            st.setCam({ yaw: c.yaw - dx * 0.42, pitch: clamp(c.pitch + dy * 0.42, -89.9, 89.9) });
        } else if (P.mode === 'pan') {
            const v = viewOf(st.cam);
            st.setCam({ target: add(st.cam.target, add(scale(v.r, -dx / v.s), scale(v.u, dy / v.s))) });
        } else if (P.mode === 'drag' && P.ds) {
            const v = viewOf(st.cam);
            dragTo(P.ds, v.ray(p.x, p.y), e.shiftKey);
        }
    };

    const onPointerUp = (e: React.PointerEvent) => {
        const P = ptr.current;
        const wasPinch = P.mode === 'pinch';
        pointers.current.delete(e.pointerId);
        if (!wasPinch && !P.moved && (P.mode === 'maybe' || P.mode === 'maybe-drag' || P.mode === 'pan') && e.button !== 2) {
            const p = local(e);
            const v = viewOf(getApp().cam);
            let id = P.id;
            if (!id && three.current) id = three.current.pick(v, p.x, p.y);
            toolClick(id, v.ray(p.x, p.y), e.shiftKey || e.ctrlKey || e.metaKey);
        }
        if (pointers.current.size === 0) {
            P.mode = 'none';
            P.ds = null;
            setDragging(null);
            setOrbiting(false);
        } else if (wasPinch) {
            P.mode = 'none';
        }
    };

    const prompt = tool !== 'select' ? currentPrompt() : '';
    const t = activeTool();

    return (
        <div
            ref={wrap}
            className={`s-view ${display.mode === 'sgk' ? 'sgk' : ''} ${dragging ? 'dragging' : ''} ${orbiting ? 'orbiting' : ''} ${tool !== 'select' ? 'tooling' : ''}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={() => ptr.current.mode === 'none' && getApp().setHover(null)}
            onContextMenu={(e) => e.preventDefault()}
            onDoubleClick={(e) => {
                if (!targetOf(e.target).id && !(e.target as Element).closest('.vp-ui')) getApp().requestFit();
            }}
        >
            <svg ref={shadowRef} className="floor-shadow" aria-hidden="true" />
            <canvas ref={canvas} aria-hidden="true" style={{ display: gl ? 'block' : 'none' }} />
            <svg ref={svgRef} className="overlay" width={size.w} height={size.h} viewBox={`0 0 ${size.w || 1} ${size.h || 1}`} role="img" aria-label={`Hình ${doc.name}`} />
            <div className="vp-free">
                <div className="vp-frame" ref={frameRef} />
                {!doc.order.length && (
                    <div className="vp-empty">
                        <Icon name="shapes" size={28} />
                        <b>Dự án trống</b>
                        <span>
                            Chọn một công cụ để dựng điểm, đoạn, mặt phẳng, hoặc mở <b>Khối mẫu</b> để thêm sẵn một khối.
                        </span>
                    </div>
                )}
                {prompt && (
                    <div className="prompt-pill glass vp-ui">
                        <Icon name={t.icon} size={17} />
                        <b>{t.label}</b>
                        <span className="prompt-text">{prompt}</span>
                        {t.steps && t.steps.length > 1 && (
                            <span className="dots" aria-hidden="true">
                                {t.steps.map((_, i) => (
                                    <i key={i} className={i < picks.length ? 'done' : ''} />
                                ))}
                            </span>
                        )}
                        {t.multi && (
                            <button className="btn sm primary" onClick={finishMulti} disabled={picks.length < t.multi.min}>
                                Xong
                            </button>
                        )}
                        <button className="icon-btn" onClick={() => getApp().setTool('select')} aria-label="Huỷ công cụ" title="Huỷ công cụ (Esc)">
                            <Icon name="x" size={16} />
                        </button>
                    </div>
                )}
                {relationResult && <RelationCard a={relationResult.a} b={relationResult.b} />}
                <Gizmo />
                <div className="view-ctrl glass vp-ui desktop-only">
                    <button className="icon-btn" title="Thu nhỏ" aria-label="Thu nhỏ" onClick={() => zoomBy(1.25)}>
                        <Icon name="zoom-out" />
                    </button>
                    <button className="icon-btn" title="Phóng to" aria-label="Phóng to" onClick={() => zoomBy(0.8)}>
                        <Icon name="zoom-in" />
                    </button>
                    <button className="icon-btn" title="Căn khung (F)" aria-label="Căn khung" onClick={() => getApp().requestFit()}>
                        <Icon name="maximize" />
                    </button>
                    <span className="sep" />
                    <button className="tx-btn" title={cam.ortho ? 'Đang chiếu song song. Bấm để xem phối cảnh (O)' : 'Đang xem phối cảnh. Bấm để chiếu song song (O)'} aria-label="Đổi phép chiếu" onClick={() => getApp().setCam({ ortho: !cam.ortho })}>
                        <Icon name={cam.ortho ? 'box' : 'orbit'} size={17} /> {cam.ortho ? 'Song song' : 'Phối cảnh'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------ con quay trục

function Gizmo() {
    const cam = useApp((s) => s.cam);
    const v = makeView(cam, 100, 100);
    const R = 27;
    const axes: { k: 'x' | 'y' | 'z'; d: V3; c: string }[] = [
        { k: 'x', d: [1, 0, 0], c: '#e0607e' },
        { k: 'y', d: [0, 1, 0], c: '#2fae86' },
        { k: 'z', d: [0, 0, 1], c: '#4f7fe0' }
    ];
    const items = axes
        .map((a) => ({ ...a, x: 43 + dot(a.d, v.r) * R, y: 43 - dot(a.d, v.u) * R, depth: dot(a.d, v.f) }))
        .sort((p, q) => q.depth - p.depth);
    const go = (k: 'x' | 'y' | 'z') => {
        const st = getApp();
        if (k === 'x') st.setCam({ yaw: 0, pitch: 0 });
        if (k === 'y') st.setCam({ yaw: 90, pitch: 0 });
        if (k === 'z') st.setCam({ yaw: -90, pitch: 89.9 });
    };
    return (
        <svg className="gizmo vp-ui" viewBox="0 0 86 86" role="group" aria-label="Hướng trục: nhấn để nhìn dọc theo trục">
            {items.map((a) => (
                <g key={a.k} onClick={() => go(a.k)} style={{ cursor: 'pointer' }} opacity={a.depth > 0.2 ? 0.6 : 1}>
                    <line x1={43} y1={43} x2={a.x} y2={a.y} stroke={a.c} strokeWidth={2.2} strokeLinecap="round" />
                    <circle cx={a.x} cy={a.y} r={9.5} fill={a.c} />
                    <text x={a.x} y={a.y + 0.6} textAnchor="middle" dominantBaseline="central" className="axis-name">
                        {a.k}
                    </text>
                    <title>{`Nhìn dọc theo trục O${a.k}`}</title>
                </g>
            ))}
        </svg>
    );
}

// ------------------------------------------------------------------ kết quả kiểm tra quan hệ

function RelationCard({ a, b }: { a: string; b: string }) {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const set = useApp((s) => s.set);
    if (!doc.objects[a] || !doc.objects[b]) return null;
    const rels = relationOf(doc, computed, a, b);
    const cls = (c: string) => (c === 'construct' || c === 'exact' || c === 'tolerance' ? 'ok' : c === 'near' ? 'warn' : '');
    return (
        <div className="floating-card glass vp-ui">
            <div className="fc-head">
                <b>
                    Quan hệ giữa <Notation text={doc.objects[a].name} /> và <Notation text={doc.objects[b].name} />
                </b>
                <button className="icon-btn" onClick={() => set({ relationResult: null })} aria-label="Đóng">
                    <Icon name="x" size={16} />
                </button>
            </div>
            {rels.length === 0 && <p className="muted">Không có quan hệ nào để kiểm tra cho cặp đối tượng này.</p>}
            {rels.map((r, i) => (
                <div className="fact" key={i}>
                    <span className={`badge ${cls(r.certainty)}`}>{r.certainty === 'no' ? 'Sai' : r.certainty === 'near' ? 'Gần đúng' : 'Đúng'}</span>
                    <div>
                        <b>{r.text}</b>
                        <small className="muted">
                            {CERTAINTY_TEXT[r.certainty]}
                            {r.detail ? ` · ${r.detail}` : ''}
                        </small>
                    </div>
                </div>
            ))}
        </div>
    );
}
