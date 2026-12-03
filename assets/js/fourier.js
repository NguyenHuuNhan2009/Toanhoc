/* =====================================================================
   Vẽ mọi hình bằng vòng tròn — chuỗi Fourier phức (epicycle)

   Một đường khép kín z(t) = x(t) + i·y(t), t ∈ [0; 2π), được tách thành
   tổng các vòng tròn quay đều:   z(t) = Σ c_k · e^{ikt}
   Mỗi hệ số c_k là một vòng tròn bán kính |c_k|, quay k vòng trong một chu kì,
   bắt đầu ở góc arg(c_k). Vòng sau gắn vào đầu vòng trước như mặt trăng quanh
   hành tinh; đầu vòng cuối cùng chính là ngòi bút.

   Chỉ dùng canvas 2D, chỉ chạy khi khung đang hiện trên màn hình.
   ===================================================================== */

const TAU = Math.PI * 2;
const N = 256; // số điểm lấy mẫu trên hình → tối đa 255 vòng tròn quay + 1 tâm
const GHOST = N * 2; // số điểm vẽ hình xấp xỉ (gấp đôi N: điểm thứ 2n trùng điểm gốc thứ n)
const PERIOD = 10; // giây cho một vòng vẽ

/* ---- Hình mẫu: đường SVG đơn giản (M, L, C, Z), toạ độ tuỳ ý — tự căn giữa ---- */
const PATHS = {
    // chữ π (viền ngoài)
    pi: 'M12 34 C14 26 20 22 30 22 L88 22 L88 32 L70 32 L70 74 C70 79 72 81 76 81 C79 81 81 79 82 76 L88 78 C86 85 81 89 75 89 C65 89 60 84 60 74 L60 32 L40 32 C40 52 36 72 26 88 L16 88 C26 70 30 52 30 32 C22 32 18 34 16 38 Z'
};

// chữ ký liền nét N–H–N: đi hết một lượt rồi lặp ngược lại để thành đường khép kín
function monogram() {
    // các chữ nối nhau ở chân (như nét gạch dưới chữ ký), không nối trên đầu để khỏi đọc nhầm
    const pts = [
        [10, 90], [10, 10], [60, 90], [60, 10], [60, 90], // N
        [100, 90], [100, 10], [100, 50], [150, 50], [150, 10], [150, 90], // H
        [190, 90], [190, 10], [240, 90], [240, 10] // N
    ];
    return pts.concat(pts.slice(0, -1).reverse());
}

function heart() {
    const out = [];
    for (let i = 0; i < 400; i++) {
        const t = (i / 400) * TAU;
        out.push([16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
    }
    return out;
}

function star() {
    const out = [];
    for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 0.4 : 1;
        out.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return out;
}

/* Đọc đường SVG (chỉ M, L, C, Z tuyệt đối) thành dãy điểm */
function pathPoints(d, seg = 24) {
    const tok = d.match(/[MLCZ]|-?\d*\.?\d+/g) || [];
    const out = [];
    let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0;
    const num = () => parseFloat(tok[i++]);
    while (i < tok.length) {
        if (/[MLCZ]/.test(tok[i])) cmd = tok[i++];
        if (cmd === 'M') {
            x = sx = num();
            y = sy = num();
            out.push([x, y]);
            cmd = 'L';
        } else if (cmd === 'L') {
            x = num();
            y = num();
            out.push([x, y]);
        } else if (cmd === 'C') {
            const x1 = num(), y1 = num(), x2 = num(), y2 = num(), x3 = num(), y3 = num();
            for (let s = 1; s <= seg; s++) {
                const t = s / seg, u = 1 - t;
                out.push([
                    u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
                    u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3
                ]);
            }
            x = x3;
            y = y3;
        } else if (cmd === 'Z') {
            out.push([sx, sy]);
            cmd = '';
        } else i++;
    }
    return out;
}

const SHAPES = {
    pi: () => pathPoints(PATHS.pi),
    nhn: monogram,
    heart,
    star
};

/* Lấy N điểm cách đều theo độ dài trên đường khép kín, rồi căn giữa, co về khung [−1; 1] */
function prepare(pts) {
    const P = pts.slice();
    const a = P[0], b = P[P.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-9) P.push(a);
    const cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = cum[cum.length - 1] || 1;
    const z = new Float64Array(N * 2);
    let j = 0;
    for (let n = 0; n < N; n++) {
        const s = (n * L) / N;
        while (j < cum.length - 2 && cum[j + 1] < s) j++;
        const seg = cum[j + 1] - cum[j] || 1;
        const t = (s - cum[j]) / seg;
        z[2 * n] = P[j][0] + (P[j + 1][0] - P[j][0]) * t;
        z[2 * n + 1] = P[j][1] + (P[j + 1][1] - P[j][1]) * t;
    }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let n = 0; n < N; n++) {
        x0 = Math.min(x0, z[2 * n]);
        x1 = Math.max(x1, z[2 * n]);
        y0 = Math.min(y0, z[2 * n + 1]);
        y1 = Math.max(y1, z[2 * n + 1]);
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const k = 2 / Math.max(x1 - x0, y1 - y0, 1e-9);
    for (let n = 0; n < N; n++) {
        z[2 * n] = (z[2 * n] - cx) * k;
        z[2 * n + 1] = (z[2 * n + 1] - cy) * k;
    }
    return { z, hx: ((x1 - x0) * k) / 2, hy: ((y1 - y0) * k) / 2 };
}

/* Biến đổi Fourier rời rạc: c_k = (1/N) Σ z_n · e^{−2πikn/N}, k = −N/2 … N/2−1
   Xếp tâm (k = 0) trước, các vòng còn lại từ lớn tới nhỏ */
const COS = new Float64Array(N), SIN = new Float64Array(N);
for (let i = 0; i < N; i++) {
    COS[i] = Math.cos((TAU * i) / N);
    SIN[i] = Math.sin((TAU * i) / N);
}
function dft(z) {
    const out = [];
    for (let k = -N / 2; k < N / 2; k++) {
        let re = 0, im = 0;
        for (let n = 0; n < N; n++) {
            const idx = (((k * n) % N) + N) % N;
            const c = COS[idx], s = SIN[idx];
            const x = z[2 * n], y = z[2 * n + 1];
            re += x * c + y * s;
            im += y * c - x * s;
        }
        re /= N;
        im /= N;
        out.push({ k, re, im, amp: Math.hypot(re, im), ph: Math.atan2(im, re) });
    }
    out.sort((a, b) => (a.k === 0 ? -1 : b.k === 0 ? 1 : b.amp - a.amp));
    return out;
}

export const MAX_CIRCLES = N - 1;

export function createFourier(canvas, opts = {}) {
    const ctx = canvas.getContext('2d');
    const reduced = !!opts.reducedMotion;
    const steps = opts.steps || [1, 5, 25, 255];
    let step = Math.max(0, Math.min(steps.length - 1, opts.startStep ?? steps.length - 1));
    let coef = [], hx = 1, hy = 1;
    let src = null; // N điểm của hình gốc (đã căn giữa, nửa cạnh lớn = 1)
    let K = 0, fit = 0, shape = 'pi';
    const ghost = new Float64Array((GHOST + 1) * 2);
    let W = 0, H = 0, pr = 1;
    let colors = { ink: '#e8e6e1', gold: '#d6b97c' };
    let phase = reduced ? 0.999 : 0;
    let mode = 'play'; // 'play' | 'draw'
    let stroke = null;
    let auto = false, autoT = 0;
    let active = false, raf = 0, last = 0;

    function readColors() {
        const cs = getComputedStyle(document.documentElement);
        colors = {
            ink: cs.getPropertyValue('--ink').trim() || colors.ink,
            gold: cs.getPropertyValue('--gold').trim() || colors.gold
        };
    }

    function info() {
        opts.onInfo?.({ K, fit, shape, step, auto, mode });
    }

    // hình xấp xỉ với K vòng tròn: tính sẵn GHOST điểm (chỉ khi đổi K / đổi hình)
    function rebuild() {
        K = Math.min(steps[step], coef.length - 1);
        const c0 = coef[0];
        for (let m = 0; m <= GHOST; m++) {
            const t = (TAU * m) / GHOST;
            let x = c0.re, y = c0.im;
            for (let j = 1; j <= K; j++) {
                const c = coef[j];
                const a = c.k * t + c.ph;
                x += c.amp * Math.cos(a);
                y += c.amp * Math.sin(a);
            }
            ghost[2 * m] = x;
            ghost[2 * m + 1] = y;
        }
        // độ khớp = 1 − khoảng cách trung bình tới hình gốc (tính theo nửa cạnh lớn của hình)
        // điểm gốc thứ n ứng với t = 2πn/N = điểm thứ 2n của hình xấp xỉ
        let err = 0;
        for (let n = 0; n < N; n++) err += Math.hypot(ghost[4 * n] - src[2 * n], ghost[4 * n + 1] - src[2 * n + 1]);
        fit = Math.max(0, 1 - err / N);
        info();
        requestDraw();
    }

    function load(points) {
        const p = prepare(points);
        src = p.z;
        coef = dft(p.z);
        hx = Math.max(p.hx, 0.2);
        hy = Math.max(p.hy, 0.2);
        if (!reduced) phase = 0;
        rebuild();
    }

    function resize() {
        const r = canvas.getBoundingClientRect();
        W = Math.max(1, r.width);
        H = Math.max(1, r.height);
        pr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(W * pr);
        canvas.height = Math.round(H * pr);
        requestDraw();
    }

    /* ---- Vẽ ---- */
    function view() {
        const s = Math.min(((W / 2) * 0.86) / hx, ((H / 2) * 0.8) / hy);
        return { s, cx: W / 2, cy: H / 2 };
    }

    function drawPlay() {
        const { s, cx, cy } = view();
        const X = (i) => cx + ghost[2 * i] * s;
        const Y = (i) => cy + ghost[2 * i + 1] * s;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // hình xấp xỉ đầy đủ (mờ) — thấy ngay hình sẽ được vẽ
        ctx.globalAlpha = 0.2;
        ctx.strokeStyle = colors.ink;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(X(0), Y(0));
        for (let m = 1; m <= GHOST; m++) ctx.lineTo(X(m), Y(m));
        ctx.stroke();

        // nét bút đã vẽ trong vòng này: phần cũ dịu, đoạn mới sáng như đuôi sao chổi
        const end = Math.floor(phase * GHOST);
        const head = Math.max(0, end - Math.round(GHOST * 0.22));
        ctx.strokeStyle = colors.gold;
        if (end > 0) {
            ctx.globalAlpha = 0.55;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(X(0), Y(0));
            for (let m = 1; m <= head; m++) ctx.lineTo(X(m), Y(m));
            ctx.stroke();
            ctx.globalAlpha = 0.16;
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(X(head), Y(head));
            for (let m = head + 1; m <= end; m++) ctx.lineTo(X(m), Y(m));
            ctx.stroke();
            ctx.globalAlpha = 1;
            ctx.lineWidth = 2.2;
            ctx.stroke();
        }

        // chuỗi vòng tròn tại thời điểm hiện tại
        const t = phase * TAU;
        let x = cx + coef[0].re * s, y = cy + coef[0].im * s;
        const circles = new Path2D();
        const arms = new Path2D();
        arms.moveTo(x, y);
        for (let j = 1; j <= K; j++) {
            const c = coef[j];
            const r = c.amp * s;
            const a = c.k * t + c.ph;
            if (r > 0.7) {
                circles.moveTo(x + r, y);
                circles.arc(x, y, r, 0, TAU);
            }
            x += r * Math.cos(a);
            y += r * Math.sin(a);
            arms.lineTo(x, y);
        }
        ctx.globalAlpha = 0.14;
        ctx.strokeStyle = colors.ink;
        ctx.lineWidth = 1;
        ctx.stroke(circles);
        ctx.globalAlpha = 0.5;
        ctx.stroke(arms);

        // ngòi bút
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = colors.gold;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, TAU);
        ctx.fill();
    }

    function drawStroke() {
        if (!stroke || stroke.length < 2) return;
        ctx.globalAlpha = 1;
        ctx.strokeStyle = colors.gold;
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(stroke[0][0], stroke[0][1]);
        for (let i = 1; i < stroke.length; i++) ctx.lineTo(stroke[i][0], stroke[i][1]);
        ctx.stroke();
        // gợi ý: đường sẽ tự khép lại về điểm đầu
        ctx.globalAlpha = 0.35;
        ctx.setLineDash([3, 6]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(stroke[stroke.length - 1][0], stroke[stroke.length - 1][1]);
        ctx.lineTo(stroke[0][0], stroke[0][1]);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    function draw() {
        ctx.setTransform(pr, 0, 0, pr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        if (mode === 'draw') drawStroke();
        else if (coef.length) drawPlay();
        ctx.globalAlpha = 1;
    }

    let pending = 0;
    function requestDraw() {
        if (raf || pending) return;
        pending = requestAnimationFrame(() => {
            pending = 0;
            draw();
        });
    }

    function loop(now) {
        raf = 0;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (mode === 'play') {
            phase = (phase + dt / PERIOD) % 1;
            if (auto) {
                autoT += dt;
                if (autoT > 0.9) {
                    autoT = 0;
                    if (step < steps.length - 1) {
                        step++;
                        rebuild();
                    } else {
                        auto = false;
                        info();
                    }
                }
            }
        }
        draw();
        if (active) raf = requestAnimationFrame(loop);
    }

    function setActive(v) {
        active = v && !reduced && !document.hidden;
        if (active && !raf) {
            last = performance.now();
            raf = requestAnimationFrame(loop);
        } else if (!active && raf) {
            cancelAnimationFrame(raf);
            raf = 0;
        }
        if (!active) requestDraw();
    }
    let wanted = false;
    document.addEventListener('visibilitychange', () => setActive(wanted));

    /* ---- Tự vẽ bằng ngón tay / chuột ---- */
    const pos = (e) => {
        const r = canvas.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
    };
    canvas.addEventListener('pointerdown', (e) => {
        if (mode !== 'draw') return;
        e.preventDefault();
        canvas.setPointerCapture?.(e.pointerId);
        stroke = [pos(e)];
        requestDraw();
    });
    canvas.addEventListener('pointermove', (e) => {
        if (mode !== 'draw' || !stroke) return;
        const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
        for (const ev of list.length ? list : [e]) {
            const p = pos(ev);
            const q = stroke[stroke.length - 1];
            if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 1.5) stroke.push(p);
        }
        requestDraw();
    });
    const finish = () => {
        if (mode !== 'draw' || !stroke) return;
        let len = 0;
        for (let i = 1; i < stroke.length; i++) len += Math.hypot(stroke[i][0] - stroke[i - 1][0], stroke[i][1] - stroke[i - 1][1]);
        const pts = stroke;
        stroke = null;
        if (pts.length < 8 || len < 60) {
            requestDraw();
            opts.onDrawn?.(false);
            return;
        }
        mode = 'play';
        shape = 'draw';
        load(pts);
        opts.onDrawn?.(true);
    };
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);

    /* ---- Khởi động ---- */
    readColors();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);
    resize();
    load(SHAPES.pi());

    return {
        setShape(name) {
            if (!SHAPES[name]) return;
            mode = 'play';
            stroke = null;
            shape = name;
            load(SHAPES[name]());
        },
        setStep(i) {
            auto = false;
            step = Math.max(0, Math.min(steps.length - 1, i));
            rebuild();
        },
        setAuto(on) {
            auto = !!on && !reduced;
            if (auto) {
                mode = 'play';
                step = 0;
                autoT = 0;
                phase = 0;
                rebuild();
            } else info();
        },
        startDraw() {
            // đang "hiện dần" (số vòng tròn còn ít): nét vẽ mới quay về mức mặc định
            if (auto) step = Math.max(0, Math.min(steps.length - 1, opts.startStep ?? step));
            auto = false;
            mode = 'draw';
            stroke = null;
            info();
            requestDraw();
        },
        cancelDraw() {
            if (mode !== 'draw') return;
            mode = 'play';
            stroke = null;
            info();
            requestDraw();
        },
        setActive(v) {
            wanted = v;
            setActive(v);
        },
        setTheme() {
            readColors();
            requestDraw();
        }
    };
}
