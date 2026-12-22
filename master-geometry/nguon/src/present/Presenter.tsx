// Trình chiếu lời giải: hình tự dựng từng bước (vẽ dần cạnh, bật đỉnh, hiện mặt), camera xoay chậm,
// thẻ bên cạnh trình bày đề bài, giả thiết, công thức, từng bước tính và kết quả — như một video giảng giải.

import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Id } from '../geometry-core/types';
import { makeView, type CameraState, type Frame } from '../renderer-2d/camera';
import { drawScene } from '../renderer-2d/draw';
import { fitToPoints, scenePointsForFit } from '../renderer-2d/fit';
import { buildScene, type SceneModel } from '../renderer-2d/scene';
import { svgInner } from '../renderer-2d/svg';
import { ThreeLayer } from '../renderer-3d/threeLayer';
import { isLetterUnit } from '../geometry-core/exact';
import { getApp, useApp } from '../store/store';
import { answerLatex } from '../ui/format';
import { BrandMark } from '../ui/Brand';
import { Icon } from '../ui/icons';
import { Notation } from '../ui/Notation';
import { RichText, StepTex, Tex } from '../ui/Katex';
import { applyFrame, progressAt } from './frame';
import { buildScript, timeline, visibleThrough, type Shot } from './script';

const SPEEDS = [0.75, 1, 1.5, 2];
/** những phần của thẻ đã hiện: số bước tính, kết quả, kết luận đúng/sai */
interface Reveal {
    steps: number;
    result: boolean;
    verdict: boolean;
}
const START: Reveal = { steps: 0, result: false, verdict: false };
// hộp thoại dựng video (kèm bộ mã hóa) chỉ nạp khi bấm "Tải video"
const VideoDialog = lazy(() => import('../video/VideoDialog'));
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function Presenter() {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const display = useApp((s) => s.display);
    const dark = useApp((s) => s.theme === 'dark');
    const startCam = useApp((s) => s.cam);
    const quality = useApp((s) => s.quality);

    const shots = useMemo(() => buildScript(doc, computed), [doc, computed]);
    const { starts, total } = useMemo(() => timeline(shots), [shots]);

    const [idx, setIdx] = useState(0);
    const [playing, setPlaying] = useState(true);
    const [speed, setSpeed] = useState(1);
    const [orbit, setOrbit] = useState(true);
    const [ended, setEnded] = useState(false);
    const [reveal, setReveal] = useState<Reveal>(START);
    const [full, setFull] = useState(false);
    const [size, setSize] = useState<{ w: number; h: number; frame: Frame }>({ w: 0, h: 0, frame: { x: 0, y: 0, w: 1, h: 1 } });
    const [gl, setGl] = useState(true);
    const [video, setVideo] = useState(false);
    const videoOpen = useRef(false);
    videoOpen.current = video;

    const root = useRef<HTMLDivElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const free = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const svg = useRef<SVGSVGElement>(null);
    const fill = useRef<HTMLSpanElement>(null);
    const clock = useRef<HTMLSpanElement>(null);
    const three = useRef<ThreeLayer | null>(null);
    const tShot = useRef(0);
    const user = useRef({ yaw: 0, pitch: 0, zoom: 1, orbit: 0, drag: null as null | { x: number; y: number }, idleUntil: 0 });
    const live = useRef({ idx, playing, speed, orbit });
    live.current = { idx, playing, speed, orbit };

    const opts = useMemo(() => ({ ...display, stepLimit: undefined, measures: true, labels: true, dark }), [display, dark]);

    // cảnh đầy đủ (để căn khung một lần cho cả buổi trình chiếu) và cảnh của từng cảnh quay
    const fullScene = useMemo(() => buildScene(doc, computed, opts), [doc, computed, opts]);
    const shotScenes = useRef(new Map<number, SceneModel>());
    useEffect(() => shotScenes.current.clear(), [doc, computed, opts]);
    const sceneFor = (k: number) => {
        let s = shotScenes.current.get(k);
        if (!s) {
            const vis = visibleThrough(shots, k, doc);
            s = buildScene({ ...doc, order: doc.order.filter((id) => vis.has(id)) }, computed, opts);
            shotScenes.current.set(k, s);
        }
        return s;
    };

    const cam0 = useMemo<CameraState | null>(() => {
        if (!size.w) return null;
        const base: CameraState = { ...startCam, pitch: clamp(startCam.pitch, 14, 40) };
        return fitToPoints(base, scenePointsForFit(fullScene, display.axes), size.frame.w, size.frame.h, size.w < 600 ? 0.09 : 0.12);
    }, [size, fullScene, startCam, display.axes]);

    // ---- kích thước & lớp WebGL
    useLayoutEffect(() => {
        const el = stage.current!,
            fr = free.current!;
        const ro = new ResizeObserver(() => {
            const a = el.getBoundingClientRect(),
                b = fr.getBoundingClientRect();
            setSize({ w: Math.round(a.width), h: Math.round(a.height), frame: { x: b.left - a.left, y: b.top - a.top, w: Math.max(80, b.width), h: Math.max(80, b.height) } });
        });
        ro.observe(el);
        ro.observe(fr);
        try {
            three.current = new ThreeLayer(canvas.current!, quality);
            setGl(true);
        } catch {
            three.current = null;
            setGl(false);
        }
        return () => {
            ro.disconnect();
            three.current?.dispose();
            three.current = null;
        };
    }, [quality]);
    useLayoutEffect(() => {
        if (size.w && three.current) three.current.setSize(size.w, size.h, window.devicePixelRatio || 1);
    }, [size]);

    // ---- vòng lặp khung hình
    const frameKey = useRef('');
    useEffect(() => {
        if (!cam0) return;
        let raf = 0;
        let last = performance.now();
        const accent = dark ? '#ffb547' : '#ee8420';
        const draw = (now: number) => {
            const dt = Math.min(0.1, (now - last) / 1000);
            last = now;
            const L = live.current;
            const shot = shots[L.idx];
            if (L.playing && shot) {
                tShot.current += dt * L.speed;
                if (tShot.current >= shot.dur) {
                    if (L.idx < shots.length - 1) {
                        tShot.current = 0;
                        setIdx(L.idx + 1);
                        live.current.idx = L.idx + 1;
                    } else {
                        tShot.current = shot.dur;
                        setPlaying(false);
                        setEnded(true);
                    }
                }
            }
            const U = user.current;
            if (L.orbit && (L.playing || L.idx === shots.length - 1) && !U.drag && now > U.idleUntil) U.orbit += dt * 7;
            const k = live.current.idx;
            const t = tShot.current;
            const cur = shots[k];
            if (cur && size.w && svg.current) {
                const scene = sceneFor(k);
                const frame = applyFrame(scene, progressAt(shots, k, t), cur.highlights, t, { accent, plane: dark ? '#4fd1a5' : '#2fae84', markSize: scene.bounds.R * 0.08 });
                const cam: CameraState = { ...cam0, yaw: cam0.yaw + U.orbit + U.yaw, pitch: clamp(cam0.pitch + U.pitch, -85, 85), dist: cam0.dist * U.zoom };
                const view = makeView(cam, size.w, size.h, size.frame);
                if (three.current) {
                    const key = `${k}|` + frame.faces.map((f) => `${f.id}:${f.opacity.toFixed(3)}`).join(',') + frame.rounds.map((r) => r.opacity.toFixed(3)).join(',') + frame.spheres.length + frame.surfaces.map((s) => s.opacity.toFixed(3)).join(',');
                    if (key !== frameKey.current) {
                        frameKey.current = key;
                        three.current.update(frame, { mode: opts.mode, dark, grid: opts.grid });
                    }
                    three.current.render(view);
                }
                const list = drawScene(frame, view, { hidden: opts.hidden, fills: !three.current, grid: !three.current && opts.grid, labelSize: size.w < 600 ? 16 : 19, solid: opts.mode === 'solid' });
                const { defs, body } = svgInner(list, { pal: frame.pal, uid: 'pr' });
                svg.current.innerHTML = `<defs>${defs}</defs>${body}`;
                // tiến độ & lời giải theo thời gian
                const g = starts[k] + t;
                if (fill.current) fill.current.style.width = `${(clamp(t / cur.dur, 0, 1) * 100).toFixed(2)}%`;
                if (clock.current) clock.current.textContent = `${fmtTime(g)} / ${fmtTime(total)}`;
                const steps = cur.stepAt ? cur.stepAt.filter((x) => t >= x).length : 0;
                const result = cur.resultAt != null && t >= cur.resultAt;
                const verdict = cur.verdictAt != null && t >= cur.verdictAt;
                setReveal((r) => (r.steps === steps && r.result === result && r.verdict === verdict ? r : { steps, result, verdict }));
            }
            raf = requestAnimationFrame(draw);
        };
        raf = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(raf);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cam0, shots, size, opts, dark, starts, total]);

    // ---- điều khiển
    const goTo = (k: number) => {
        const n = clamp(k, 0, shots.length - 1);
        tShot.current = 0;
        frameKey.current = '';
        setIdx(n);
        live.current.idx = n;
        setEnded(false);
        setReveal(START);
    };
    const restart = () => {
        goTo(0);
        setPlaying(true);
    };
    const toggle = () => {
        if (ended) restart();
        else setPlaying((p) => !p);
    };
    const prev = () => (tShot.current > 1.5 ? goTo(idx) : goTo(idx - 1));
    const next = () => {
        if (idx < shots.length - 1) goTo(idx + 1);
        else {
            tShot.current = shots[idx].dur;
            setEnded(true);
            setPlaying(false);
        }
    };
    const close = () => {
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
        getApp().set({ presentOpen: false });
    };
    const toggleFull = () => {
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
        else void root.current?.requestFullscreen?.().catch(() => getApp().toast('Trình duyệt không cho bật toàn màn hình', 'warn'));
    };
    useEffect(() => {
        const onFs = () => setFull(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', onFs);
        return () => document.removeEventListener('fullscreenchange', onFs);
    }, []);

    const handlers = useRef({ toggle, prev, next, close, restart });
    handlers.current = { toggle, prev, next, close, restart };
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (videoOpen.current) return;
            const h = handlers.current;
            if (e.key === ' ' || e.key === 'k') {
                e.preventDefault();
                h.toggle();
            } else if (e.key === 'ArrowRight') h.next();
            else if (e.key === 'ArrowLeft') h.prev();
            else if (e.key === 'Home') h.restart();
            else if (e.key === 'Escape' && !document.fullscreenElement) h.close();
            else if (e.key.toLowerCase() === 'f') toggleFull();
            else return;
            e.stopPropagation();
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // xoay / phóng bằng tay (tạm dừng tự xoay vài giây)
    const onPointerDown = (e: React.PointerEvent) => {
        stage.current!.setPointerCapture(e.pointerId);
        user.current.drag = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: React.PointerEvent) => {
        const U = user.current;
        if (!U.drag) return;
        U.yaw -= (e.clientX - U.drag.x) * 0.4;
        U.pitch = clamp(U.pitch + (e.clientY - U.drag.y) * 0.4, -60, 60);
        U.drag = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = () => {
        user.current.drag = null;
        user.current.idleUntil = performance.now() + 2500;
    };
    useEffect(() => {
        const el = stage.current!;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            user.current.zoom = clamp(user.current.zoom * Math.exp(clamp(e.deltaY, -120, 120) * 0.002), 0.35, 3);
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, []);

    const shot = shots[idx];
    return (
        <div className={`present ${dark ? 'dark' : ''} ${full ? 'full' : ''}`} ref={root} role="dialog" aria-modal="true" aria-label="Trình chiếu lời giải">
            <div className="present-stage" ref={stage} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onDoubleClick={() => (user.current = { ...user.current, yaw: 0, pitch: 0, zoom: 1 })}>
                <canvas ref={canvas} aria-hidden="true" style={{ display: gl ? 'block' : 'none' }} />
                <svg ref={svg} className="overlay" width={size.w} height={size.h} viewBox={`0 0 ${size.w || 1} ${size.h || 1}`} role="img" aria-label={`Hình ${doc.name}`} />
                <div className="present-brand">
                    <BrandMark size={34} />
                    <span>
                        <b>
                            <Notation text={doc.name} />
                        </b>
                        <small>MASTER GEOMETRY 3D</small>
                    </span>
                </div>
            </div>
            <div className="present-free" ref={free} aria-hidden="true" />

            <aside className="present-card" aria-live="polite">
                {shot && <ShotCard key={shot.key} shot={shot} reveal={reveal} onReplay={restart} onClose={close} />}
            </aside>

            <div className="present-bar">
                <div className="present-progress" role="group" aria-label="Các cảnh">
                    {shots.map((s, i) => (
                        <button key={s.key} className={i < idx ? 'done' : i === idx ? 'on' : ''} style={{ flexGrow: s.dur }} onClick={() => goTo(i)} title={`${s.kicker}: ${s.title}`} aria-label={`${s.kicker}: ${s.title}`}>
                            {i === idx && <span ref={fill} className="fill" />}
                        </button>
                    ))}
                </div>
                <div className="present-ctrl">
                    <button className="icon-btn restart" onClick={restart} title="Xem lại từ đầu (Home)" aria-label="Xem lại từ đầu">
                        <Icon name="skip-back" />
                    </button>
                    <button className="icon-btn" onClick={prev} title="Cảnh trước (←)" aria-label="Cảnh trước">
                        <Icon name="chevron-left" />
                    </button>
                    <button className="icon-btn play" onClick={toggle} title={playing ? 'Tạm dừng (Space)' : 'Phát (Space)'} aria-label={playing ? 'Tạm dừng' : 'Phát'}>
                        <Icon name={playing ? 'pause' : ended ? 'rotate-ccw' : 'play'} size={20} />
                    </button>
                    <button className="icon-btn" onClick={next} title="Cảnh sau (→)" aria-label="Cảnh sau">
                        <Icon name="chevron-right" />
                    </button>
                    <span className="present-count">
                        <span className="of-kind">{shot?.kicker} · </span>cảnh {idx + 1}/{shots.length}
                    </span>
                    <span ref={clock} className="present-clock mono" />
                    <span style={{ flex: 1 }} />
                    <button
                        className="chip video-chip"
                        onClick={() => {
                            setPlaying(false);
                            setVideo(true);
                        }}
                        title="Tải video trình chiếu (MP4)"
                        aria-label="Tải video trình chiếu"
                    >
                        <Icon name="film" size={18} />
                        <span className="desktop-only">Tải video</span>
                    </button>
                    <button className="chip" onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])} title="Tốc độ" aria-label={`Tốc độ ${speed}×`}>
                        {String(speed).replace('.', ',')}×
                    </button>
                    <button className={`icon-btn ${orbit ? 'on' : ''}`} onClick={() => setOrbit(!orbit)} title={orbit ? 'Đang tự xoay, nhấn để giữ yên' : 'Tự xoay hình'} aria-label="Tự xoay hình" aria-pressed={orbit}>
                        <Icon name="rotate-3d" />
                    </button>
                    <button className="icon-btn desktop-only" onClick={toggleFull} title="Toàn màn hình (F)" aria-label="Toàn màn hình">
                        <Icon name={full ? 'minimize-2' : 'maximize-2'} />
                    </button>
                    <button className="icon-btn" onClick={close} title="Thoát trình chiếu (Esc)" aria-label="Thoát trình chiếu">
                        <Icon name="x" />
                    </button>
                </div>
            </div>
            {video && (
                <Suspense fallback={null}>
                    <VideoDialog onClose={() => setVideo(false)} />
                </Suspense>
            )}
        </div>
    );
}

function fmtTime(s: number) {
    const m = Math.floor(s / 60);
    const r = Math.floor(s % 60);
    return `${m}:${String(r).padStart(2, '0')}`;
}

function ShotCard({ shot, reveal, onReplay, onClose }: { shot: Shot; reveal: Reveal; onReplay: () => void; onClose: () => void }) {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const unit = doc.settings.unitSymbol;
    const body = useRef<HTMLDivElement>(null);
    // khi hiện thêm bước/kết quả thì cuộn thẻ xuống dòng mới nhất; cảnh mới luôn bắt đầu từ đầu thẻ
    useEffect(() => {
        const el = body.current;
        if (!el) return;
        if (reveal.steps === 0 && !reveal.result && !reveal.verdict) el.scrollTop = 0;
        else el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }, [shot.key, reveal.steps, reveal.result, reveal.verdict]);

    const m = shot.measure ? computed[shot.measure] : null;
    const r = m && m.k === 'measure' ? m.result : null;
    const valueOf = (id: Id) => {
        const c = computed[id];
        if (!c || c.k !== 'measure' || !c.result.ok) return null;
        const res = c.result;
        return { title: res.title, tex: answerLatex(res, unit) };
    };

    return (
        <div className="shot" ref={body}>
            <div className="kicker">{shot.kicker}</div>
            <h2>
                <Notation text={shot.title} />
            </h2>
            {shot.text && (
                <p className={shot.key === 'intro' ? 'quote' : 'lead'}>
                    <Notation text={shot.text} />
                </p>
            )}
            {shot.lines && (
                <ul className="facts">
                    {shot.lines.map((l, i) => (
                        <li key={i} style={{ animationDelay: `${0.5 + i * 0.6}s` }}>
                            <Icon name="check" size={17} />
                            <RichText text={l} />
                        </li>
                    ))}
                </ul>
            )}
            {!r && shot.note && (
                <p className="shot-note rise" style={{ animationDelay: '1.2s' }}>
                    <Icon name="triangle-alert" size={15} /> {shot.note}
                </p>
            )}
            {r && (
                <>
                    {r.formula && (
                        <div className="formula rise" style={{ animationDelay: '0.9s' }}>
                            <span className="label">Công thức</span>
                            <Tex display>{r.formula}</Tex>
                        </div>
                    )}
                    {r.steps.length > 0 && isLetterUnit(unit) && reveal.steps > 0 && (
                        <p className="unit-note rise">
                            Các bước tính với {unit} = 1; kết quả ghi kèm đơn vị {unit}.
                        </p>
                    )}
                    {r.steps.length > 0 && (
                        <ol className="steps">
                            {r.steps.slice(0, reveal.steps).map((s, i) => (
                                <li key={i} className="rise">
                                    <StepTex>{s}</StepTex>
                                </li>
                            ))}
                        </ol>
                    )}
                    {reveal.result && (
                        <div className="answer rise">
                            <span className="label">Kết quả</span>
                            <Tex display>{answerLatex(r, unit)}</Tex>
                        </div>
                    )}
                    {reveal.result && shot.note && (
                        <p className="shot-note rise">
                            <Icon name="triangle-alert" size={15} /> {shot.note}
                        </p>
                    )}
                </>
            )}
            {shot.goal && reveal.verdict && (
                <div className={`verdict rise ${shot.goal.tone}`}>
                    <b>
                        <Icon name={shot.goal.icon} size={20} /> {shot.goal.word}
                    </b>
                    {/* chỉ có một phép đo thì giá trị đúng đã hiện ở khung kết quả ngay trên */}
                    {shot.goal.why && shot.goal.measures.length !== 1 && <RichText text={shot.goal.why[0].toUpperCase() + shot.goal.why.slice(1)} />}
                    {!shot.goal.claim && <span className="muted">Kiểm tra bằng tọa độ trên hình; bài làm vẫn cần lập luận chứng minh.</span>}
                </div>
            )}
            {shot.summary && (
                <>
                    {shot.goals && (
                        <ul className="summary goals">
                            {shot.goals.map((g, i) => (
                                <li key={i} style={{ animationDelay: `${0.3 + i * 0.5}s` }}>
                                    <span>
                                        {g.label && <b>{g.label}) </b>}
                                        <RichText text={g.text} />
                                    </span>
                                    <span className={`badge ${g.tone}`}>
                                        <Icon name={g.icon} size={13} /> {g.word}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                    {shot.summary.length > 0 && (
                        <ol className="summary">
                            {shot.summary.map((id, i) => {
                                const v = valueOf(id);
                                if (!v) return null;
                                return (
                                    <li key={id} style={{ animationDelay: `${0.3 + ((shot.goals?.length ?? 0) + i) * 0.5}s` }}>
                                        <span className="muted">
                                            <Notation text={v.title} />
                                        </span>
                                        <Tex>{v.tex}</Tex>
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                    <div className="btn-row">
                        <button className="btn primary" onClick={onReplay}>
                            <Icon name="rotate-ccw" size={16} /> Xem lại
                        </button>
                        <button className="btn" onClick={onClose}>
                            <Icon name="arrow-left" size={16} /> Về phòng dựng
                        </button>
                    </div>
                    <p className="made">Dựng bằng MASTER GEOMETRY 3D. Không chỉ nhìn hình, hãy tương tác với hình.</p>
                </>
            )}
        </div>
    );
}
