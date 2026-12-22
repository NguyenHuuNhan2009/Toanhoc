// Hình trên thẻ: chỉ vẽ khi thẻ sắp hiện trên màn hình, và xoay nhẹ khi rê chuột lên thẻ.

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { BankItem } from '../../problems/bank';
import { cardFigure, peekThumb, thumbSvg, type LiveScene } from '../../renderer-2d/thumb';
import type { CatalogEntry } from '../../solids/catalog';

// Hình xem trước được vẽ bằng lõi hình học ngay trên máy: vẽ cả 35 hình một lúc làm điện thoại chậm khựng ~1 giây.
// Vài thẻ đầu vẽ ngay; các thẻ khác chỉ vẽ khi sắp lọt vào màn hình, mỗi khung hình vẽ vài hình.
const EAGER = 4;
const queue: (() => void)[] = [];
let frame = 0;
function drain() {
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < 12) queue.shift()!();
    frame = queue.length ? requestAnimationFrame(drain) : 0;
}
function enqueue(fn: () => void) {
    queue.push(fn);
    if (!frame) frame = requestAnimationFrame(drain);
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** một lượt xoay của thẻ: đung đưa quanh góc nhìn gốc, rời chuột thì trở về đúng chỗ cũ */
class Swing {
    private raf = 0;
    private last = 0;
    private phase = 0;
    private ang = 0;
    private on = false;
    private readonly fig: LiveScene;
    private readonly base: number;
    constructor(
        private readonly el: HTMLElement,
        make: () => LiveScene,
        private readonly rest: () => string
    ) {
        this.fig = make();
        this.base = this.fig.cam.yaw;
    }
    enter() {
        this.on = true;
        this.phase = 0;
        if (!this.raf) {
            this.last = 0;
            this.raf = requestAnimationFrame(this.tick);
        }
    }
    leave() {
        this.on = false;
    }
    stop() {
        if (this.raf) cancelAnimationFrame(this.raf);
        this.raf = 0;
    }
    private tick = (now: number) => {
        const dt = this.last ? Math.min(50, now - this.last) : 16;
        this.last = now;
        this.phase += dt / 1000;
        const want = this.on ? 38 * Math.sin(this.phase * 1.25) : 0;
        this.ang += (want - this.ang) * (1 - Math.exp(-dt / 150));
        if (!this.on && Math.abs(this.ang) < 0.2) {
            this.raf = 0;
            this.ang = 0;
            this.el.innerHTML = this.rest();
            return;
        }
        this.fig.cam = { ...this.fig.cam, yaw: this.base + this.ang };
        this.el.innerHTML = this.fig.frame(dt).main;
        this.raf = requestAnimationFrame(this.tick);
    };
}

/** gắn vào thẻ: ref cho khung hình, svg để vẽ lần đầu, hover để xoay khối khi rê chuột */
export function useTile(x: CatalogEntry | BankItem, dark: boolean, index: number) {
    const eager = index < EAGER;
    const ref = useRef<HTMLDivElement>(null);
    const swing = useRef<Swing | null>(null);
    const [near, setNear] = useState(eager);
    const [, redraw] = useState(0);
    useEffect(() => {
        const el = ref.current;
        if (near || !el) return;
        const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (setNear(true), io.disconnect()), { rootMargin: '300px 0px' });
        io.observe(el);
        return () => io.disconnect();
    }, [near]);
    useEffect(() => {
        if (!near || peekThumb(x, dark)) return;
        let live = true;
        enqueue(() => {
            if (!live) return;
            thumbSvg(x, dark);
            redraw((n) => n + 1);
        });
        return () => {
            live = false;
        };
    }, [near, x, dark]);
    useEffect(
        () => () => {
            swing.current?.stop();
            swing.current = null;
        },
        [x, dark]
    );
    const hover = {
        onPointerEnter: (e: PointerEvent) => {
            if (e.pointerType !== 'mouse' || !ref.current || calm()) return;
            swing.current ??= new Swing(ref.current, () => cardFigure(x, dark), () => thumbSvg(x, dark));
            swing.current.enter();
        },
        onPointerLeave: () => swing.current?.leave()
    };
    return { ref, svg: peekThumb(x, dark) ?? (eager ? thumbSvg(x, dark) : ''), hover };
}
