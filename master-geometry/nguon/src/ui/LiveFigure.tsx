// Hình sống: vẽ bằng lõi hình học và lớp SVG (không cần WebGL), kéo để xoay, tự đung đưa nhẹ khi để yên.
// Nét thấy / nét khuất, ký hiệu góc, nhãn được tính lại ở từng góc nhìn.

import { useEffect, useRef } from 'react';
import type { LiveScene } from '../renderer-2d/thumb';

const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** build(w, h) dựng cảnh vừa khung; hàm phải giữ nguyên giữa các lần vẽ (useCallback).
 *  Đổi build mà viewKey giữ nguyên (kéo thanh trượt số đo) thì hình mới vẫn ở góc nhìn đang có. */
export function LiveFigure({ build, label, className = '', sway = 15, period = 18, viewKey = '' }: { build: (w: number, h: number) => LiveScene; label: string; className?: string; sway?: number; period?: number; viewKey?: string }) {
    const host = useRef<HTMLDivElement>(null);
    const kept = useRef<{ key: string; yaw: number; pitch: number; base: number; phase: number } | null>(null);
    useEffect(() => {
        const el = host.current;
        if (!el) return;
        const [floor, shadow, main] = ['lf-floor', 'lf-shadow', 'lf-main'].map((c) => {
            const d = document.createElement('div');
            d.className = c;
            el.append(d);
            return d;
        });
        let fig: LiveScene | null = null;
        let base = 0,
            phase = 0,
            raf = 0,
            last = 0,
            seen = true,
            holdUntil = 0;
        let grab: { id: number; x: number; y: number } | null = null;
        const still = calm();
        const paint = (dt: number) => {
            if (!fig) return;
            const f = fig.frame(dt, true);
            floor.innerHTML = f.floor;
            shadow.innerHTML = f.shadow;
            main.innerHTML = f.main;
        };
        const tick = (now: number) => {
            raf = 0;
            const gap = last ? now - last : 16;
            // tự đung đưa rất chậm: 30 khung/giây là đủ mượt, đỡ tốn pin
            if (!grab && gap < 30 && last) return loop();
            const dt = Math.min(64, gap);
            last = now;
            if (fig && !grab && now > holdUntil) {
                phase += (dt / 1000) * ((2 * Math.PI) / period);
                fig.cam = { ...fig.cam, yaw: base + sway * Math.sin(phase) };
            }
            paint(dt);
            loop();
        };
        const loop = () => {
            if (!raf && seen && (!still || grab)) raf = requestAnimationFrame(tick);
        };
        const fit = () => {
            const w = Math.round(el.clientWidth),
                h = Math.round(el.clientHeight);
            if (w < 40 || h < 40) return;
            const was = fig ? { yaw: fig.cam.yaw, pitch: fig.cam.pitch } : kept.current?.key === viewKey ? kept.current : null;
            const fresh = !fig;
            fig = build(w, h);
            if (fresh) {
                base = was && 'base' in was ? was.base : fig.cam.yaw;
                phase = was && 'phase' in was ? was.phase : 0;
            }
            if (was) fig.cam = { ...fig.cam, yaw: was.yaw, pitch: was.pitch };
            paint(0);
            loop();
        };
        const ro = new ResizeObserver(fit);
        ro.observe(el);
        const io = new IntersectionObserver((es) => {
            seen = es[es.length - 1].isIntersecting;
            last = 0;
            if (seen) loop();
            else if (raf) {
                cancelAnimationFrame(raf);
                raf = 0;
            }
        });
        io.observe(el);

        const turn = (dx: number, dy: number) => {
            if (!fig) return;
            fig.cam = { ...fig.cam, yaw: fig.cam.yaw - dx * 0.45, pitch: Math.max(4, Math.min(72, fig.cam.pitch + dy * 0.3)) };
        };
        const rest = () => {
            // đung đưa tiếp quanh góc nhìn người dùng vừa chọn
            base = fig?.cam.yaw ?? base;
            phase = 0;
            holdUntil = performance.now() + 1600;
        };
        const down = (e: PointerEvent) => {
            if (e.button) return;
            grab = { id: e.pointerId, x: e.clientX, y: e.clientY };
            el.setPointerCapture(e.pointerId);
            el.classList.add('grabbing');
            loop();
        };
        const move = (e: PointerEvent) => {
            if (!grab || grab.id !== e.pointerId) return;
            turn(e.clientX - grab.x, e.clientY - grab.y);
            grab = { id: grab.id, x: e.clientX, y: e.clientY };
        };
        const up = (e: PointerEvent) => {
            if (!grab || grab.id !== e.pointerId) return;
            grab = null;
            el.classList.remove('grabbing');
            rest();
        };
        const key = (e: KeyboardEvent) => {
            const d = { ArrowLeft: [22, 0], ArrowRight: [-22, 0], ArrowUp: [0, 16], ArrowDown: [0, -16] }[e.key];
            if (!d) return;
            e.preventDefault();
            turn(d[0], d[1]);
            rest();
            paint(0);
        };
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('keydown', key);
        // nhãn dùng phông toán: vẽ lại khi phông tải xong để chữ đúng chỗ
        void document.fonts?.ready.then(() => paint(0));
        return () => {
            if (fig) kept.current = { key: viewKey, yaw: fig.cam.yaw, pitch: fig.cam.pitch, base, phase };
            if (raf) cancelAnimationFrame(raf);
            ro.disconnect();
            io.disconnect();
            el.removeEventListener('pointerdown', down);
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerup', up);
            el.removeEventListener('pointercancel', up);
            el.removeEventListener('keydown', key);
            [floor, shadow, main].forEach((d) => d.remove());
        };
    }, [build, sway, period, viewKey]);
    return <div ref={host} className={`live-figure ${className}`} role="img" aria-label={label} tabIndex={0} />;
}
