// Khung nhìn 3D: lớp WebGL (mặt khối, khối tròn, lưới) + lớp SVG (cạnh thấy/khuất, điểm, nhãn, ký hiệu)
// dùng chung một camera. Xoay / di chuyển / phóng to, chọn, công cụ dựng, kéo điểm có ràng buộc.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { add, dot, scale, sub, type V3 } from '../../geometry-core/vec3';
import { relationOf, CERTAINTY_TEXT } from '../../relations/relations';
import { makeView, type View } from '../../renderer-2d/camera';
import { drawScene } from '../../renderer-2d/draw';
import { fitToPoints, scenePointsForFit } from '../../renderer-2d/fit';
import { buildScene, fmtName } from '../../renderer-2d/scene';
import { svgDocument, svgInner } from '../../renderer-2d/svg';
import { ThreeLayer } from '../../renderer-3d/threeLayer';
import { activeTool, beginDrag, currentPrompt, dragTo, finishMulti, toolClick, type DragState } from '../../store/actions';
import { getApp, useApp } from '../../store/store';
import { Icon } from '../icons';

export interface ViewportApi {
    png(scale?: number): Promise<Blob | null>;
    svg(): string;
    view(): View | null;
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

export function zoomAt(k: number, x: number, y: number, w: number, h: number) {
    const st = getApp();
    const cam = st.cam;
    const v = makeView(cam, w, h);
    const p: V3 = add(cam.target, add(scale(v.r, (x - w / 2) / v.s), scale(v.u, -(y - h / 2) / v.s)));
    const dist = clamp(cam.dist * k, 0.4, 600);
    const kk = dist / cam.dist;
    st.setCam({ dist, target: add(p, scale(sub(cam.target, p), kk)) });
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
    const three = useRef<ThreeLayer | null>(null);
    const [gl, setGl] = useState(true);
    const [size, setSize] = useState({ w: 0, h: 0 });
    const [dragging, setDragging] = useState<string | null>(null);
    const [orbiting, setOrbiting] = useState(false);
    const ptr = useRef<Ptr>({ mode: 'none', x: 0, y: 0, sx: 0, sy: 0, id: null, ds: null, moved: false });
    const pointers = useRef(new Map<number, { x: number; y: number }>());

    // ---- kích thước
    useLayoutEffect(() => {
        const el = wrap.current!;
        const ro = new ResizeObserver(() => {
            const r = el.getBoundingClientRect();
            setSize({ w: Math.round(r.width), h: Math.round(r.height) });
        });
        ro.observe(el);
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
    }, [size, glGen]);

    // ---- điện thoại: mở / đóng bảng trượt thì căn lại hình vào phần còn thấy
    const rightOpen = useApp((s) => s.rightOpen);
    const sheetSeen = useRef(rightOpen);
    useEffect(() => {
        if (sheetSeen.current === rightOpen) return;
        sheetSeen.current = rightOpen;
        if (window.innerWidth <= 860) getApp().requestFit();
    }, [rightOpen]);

    // ---- căn khung khi được yêu cầu
    const lastFit = useRef(-1);
    const fitAnim = useRef<number | null>(null);
    useEffect(() => {
        if (!size.w || lastFit.current === fitTick) return;
        const first = lastFit.current === -1;
        lastFit.current = fitTick;
        const st = getApp();
        const from = st.cam;
        // điện thoại: bảng trượt che phần dưới khung nhìn → căn hình vào phần còn thấy
        let inset = 0;
        const panel = st.rightOpen && window.innerWidth <= 860 ? document.querySelector<HTMLElement>('.s-panel') : null;
        if (panel && wrap.current) inset = Math.max(0, wrap.current.getBoundingClientRect().bottom - (window.innerHeight - panel.offsetHeight));
        const to = fitToPoints(from, scenePointsForFit(scene, display.axes), size.w, size.h, size.w < 600 ? 0.17 : 0.16, inset);
        if (fitAnim.current) cancelAnimationFrame(fitAnim.current);
        const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (first || still) {
            st.setCam(to);
            return;
        }
        // chuyển cảnh mượt khi căn khung lại
        const t0 = performance.now();
        const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
        const tick = (t: number) => {
            const k0 = Math.min(1, (t - t0) / 340);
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
    const drawOpts = useMemo(() => ({ hidden: display.hidden, fills: !gl, grid: !gl && display.grid, labelSize: size.w < 600 ? 15 : 16.5, solid: display.mode === 'solid' }), [display.hidden, display.grid, display.mode, gl, size.w]);
    useLayoutEffect(() => {
        if (!size.w || !svgRef.current) return;
        const view = makeView(cam, size.w, size.h);
        three.current?.render(view);
        const list = drawScene(scene, view, drawOpts);
        const { defs, body } = svgInner(list, { pal: scene.pal, interactive: true, hover, uid: 'vp', dragging });
        svgRef.current.innerHTML = `<defs>${defs}</defs>${body}`;
    }, [scene, cam, size, hover, drawOpts, dragging, glGen]);

    // ---- xuất ảnh
    useEffect(() => {
        viewportApi.current = {
            view: () => (size.w ? makeView(getApp().cam, size.w, size.h) : null),
            svg: () => {
                const view = makeView(getApp().cam, size.w, size.h);
                const list = drawScene(scene, view, { ...drawOpts, fills: true, grid: display.grid });
                return svgDocument(list, { pal: scene.pal, background: scene.pal.paper, title: getApp().doc.name });
            },
            png: async (k = 2) => {
                const view = makeView(getApp().cam, size.w, size.h);
                const c = document.createElement('canvas');
                c.width = Math.round(size.w * k);
                c.height = Math.round(size.h * k);
                const g = c.getContext('2d')!;
                g.fillStyle = scene.pal.paper;
                g.fillRect(0, 0, c.width, c.height);
                if (three.current && canvas.current) {
                    three.current.render(view);
                    g.drawImage(canvas.current, 0, 0, c.width, c.height);
                }
                const list = drawScene(scene, view, drawOpts);
                const svg = svgDocument(list, { pal: scene.pal });
                const img = new Image();
                img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
                await img.decode();
                g.drawImage(img, 0, 0, c.width, c.height);
                return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
            }
        };
        return () => {
            viewportApi.current = null;
        };
    }, [scene, size, drawOpts, display.grid]);

    // ---- bánh xe chuột (không thụ động để chặn cuộn trang)
    useEffect(() => {
        const el = wrap.current!;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const r = el.getBoundingClientRect();
            const k = Math.exp(clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.01 : 0.0022));
            zoomAt(k, e.clientX - r.left, e.clientY - r.top, r.width, r.height);
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, []);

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
            if (d > 10 && P.pinch.d > 10) zoomAt(P.pinch.d / d, cx, cy, size.w, size.h);
            const v = makeView(getApp().cam, size.w, size.h);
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
            const v = makeView(st.cam, size.w, size.h);
            st.setCam({ target: add(st.cam.target, add(scale(v.r, -dx / v.s), scale(v.u, dy / v.s))) });
        } else if (P.mode === 'drag' && P.ds) {
            const v = makeView(st.cam, size.w, size.h);
            dragTo(P.ds, v.ray(p.x, p.y), e.shiftKey);
        }
    };

    const onPointerUp = (e: React.PointerEvent) => {
        const P = ptr.current;
        const wasPinch = P.mode === 'pinch';
        pointers.current.delete(e.pointerId);
        if (!wasPinch && !P.moved && (P.mode === 'maybe' || P.mode === 'maybe-drag' || P.mode === 'pan') && e.button !== 2) {
            const p = local(e);
            const v = makeView(getApp().cam, size.w, size.h);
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
            <canvas ref={canvas} aria-hidden="true" style={{ display: gl ? 'block' : 'none' }} />
            <svg ref={svgRef} className="overlay" width={size.w} height={size.h} viewBox={`0 0 ${size.w || 1} ${size.h || 1}`} role="img" aria-label={`Hình ${doc.name}`} />
            {!doc.order.length && (
                <div className="vp-empty">
                    <Icon name="shapes" size={28} />
                    <b>Dự án trống</b>
                    <span>Chọn công cụ bên trái để dựng điểm, đoạn, mặt phẳng… hoặc nhấn Ctrl/⌘ + K để thêm một khối mẫu.</span>
                </div>
            )}
            {prompt && (
                <div className="prompt-pill glass vp-ui">
                    <Icon name={t.icon} size={16} />
                    <b style={{ whiteSpace: 'nowrap' }}>{t.label}</b>
                    <span className="muted prompt-text">{prompt}</span>
                    {t.steps && t.steps.length > 1 && (
                        <span className="dots">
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
                    <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => getApp().setTool('select')} aria-label="Huỷ công cụ">
                        <Icon name="x" size={15} />
                    </button>
                </div>
            )}
            {relationResult && <RelationCard a={relationResult.a} b={relationResult.b} />}
            <Gizmo />
            <div className="view-ctrl glass vp-ui">
                <button className="icon-btn" title="Phóng to" aria-label="Phóng to" onClick={() => zoomAt(0.8, size.w / 2, size.h / 2, size.w, size.h)}>
                    <Icon name="zoom-in" />
                </button>
                <button className="icon-btn" title="Thu nhỏ" aria-label="Thu nhỏ" onClick={() => zoomAt(1.25, size.w / 2, size.h / 2, size.w, size.h)}>
                    <Icon name="zoom-out" />
                </button>
                <button className="icon-btn" title="Căn khung (F)" aria-label="Căn khung" onClick={() => getApp().requestFit()}>
                    <Icon name="maximize" />
                </button>
                <button className={`icon-btn ${cam.ortho ? '' : 'on'}`} title={cam.ortho ? 'Đang chiếu song song (O: phối cảnh)' : 'Đang phối cảnh (O: song song)'} aria-label="Đổi phép chiếu" onClick={() => getApp().setCam({ ortho: !cam.ortho })}>
                    <Icon name={cam.ortho ? 'box' : 'orbit'} />
                </button>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------ con quay trục

function Gizmo() {
    const cam = useApp((s) => s.cam);
    const v = makeView(cam, 100, 100);
    const R = 30;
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
        <svg className="gizmo glass vp-ui" viewBox="0 0 86 86" role="group" aria-label="Hướng trục — nhấn để nhìn dọc theo trục">
            {items.map((a) => (
                <g key={a.k} onClick={() => go(a.k)} style={{ cursor: 'pointer' }} opacity={a.depth > 0.2 ? 0.55 : 1}>
                    <line x1={43} y1={43} x2={a.x} y2={a.y} stroke={a.c} strokeWidth={2.4} strokeLinecap="round" />
                    <circle cx={a.x} cy={a.y} r={8} fill={a.c} />
                    <text x={a.x} y={a.y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700} fill="#fff" fontStyle="italic">
                        {a.k}
                    </text>
                    <title>{`Nhìn dọc theo trục O${a.k}`}</title>
                </g>
            ))}
            <circle cx={43} cy={43} r={2.5} fill="currentColor" opacity={0.6} />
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Icon name="list-checks" size={17} />
                <b style={{ flex: 1 }}>
                    Quan hệ giữa {fmtName(doc.objects[a].name)} và {fmtName(doc.objects[b].name)}
                </b>
                <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => set({ relationResult: null })} aria-label="Đóng">
                    <Icon name="x" size={15} />
                </button>
            </div>
            {rels.length === 0 && <p className="muted">Không có quan hệ nào để kiểm tra cho cặp đối tượng này.</p>}
            {rels.map((r, i) => (
                <div className="fact" key={i}>
                    <span className={`badge ${cls(r.certainty)}`} style={{ flex: 'none' }}>
                        {r.certainty === 'no' ? 'Sai' : r.certainty === 'near' ? 'Gần đúng' : 'Đúng'}
                    </span>
                    <div>
                        <div style={{ fontWeight: 600 }}>{r.text}</div>
                        <div className="muted" style={{ fontSize: 12 }}>
                            {CERTAINTY_TEXT[r.certainty]} · <span className="mono">{r.detail}</span>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
