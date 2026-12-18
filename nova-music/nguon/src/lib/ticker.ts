/* Một vòng requestAnimationFrame duy nhất cho cả ứng dụng:
   phân tích âm thanh → vẽ 3D → cập nhật giao diện, theo đúng thứ tự trong cùng một khung hình. */

export type TickFn = (dt: number, time: number) => void;

interface Entry {
    fn: TickFn;
    order: number;
}

const entries: Entry[] = [];
let raf = 0;
let last = 0;
let elapsed = 0;

function loop(now: number) {
    raf = requestAnimationFrame(loop);
    // giới hạn dt để tránh nhảy cóc khi tab bị treo / quay lại
    const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 1 / 60;
    last = now;
    elapsed += dt;
    for (let i = 0; i < entries.length; i++) {
        try {
            entries[i].fn(dt, elapsed);
        } catch (err) {
            console.error('[NOVA] lỗi trong vòng vẽ:', err);
        }
    }
}

function start() {
    if (!raf && !document.hidden) {
        last = 0;
        raf = requestAnimationFrame(loop);
    }
}

function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
}

document.addEventListener('visibilitychange', () => (document.hidden ? stop() : entries.length && start()));

export const ticker = {
    add(fn: TickFn, order = 0) {
        const e = { fn, order };
        entries.push(e);
        entries.sort((a, b) => a.order - b.order);
        start();
        return () => {
            const i = entries.indexOf(e);
            if (i >= 0) entries.splice(i, 1);
            if (!entries.length) stop();
        };
    },
    get time() {
        return elapsed;
    }
};
