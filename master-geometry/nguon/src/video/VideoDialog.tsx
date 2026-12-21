// Hộp thoại "Tải video trình chiếu": chọn khổ (ngang cho máy chiếu/YouTube, dọc cho TikTok/Reels/Zalo)
// và độ nét, xem trước, dựng video ngay trên máy (có tiến độ, huỷ được), rồi tải xuống hoặc chia sẻ.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store/store';
import { Icon } from '../ui/icons';
import { VideoComposer, type Aspect } from './compose';
import { encodeVideo, videoSupport, type VideoFile } from './encode';

const FPS = 30;

type Phase = { k: 'setup' } | { k: 'work'; done: number; started: number } | { k: 'done'; file: VideoFile; url: string; secs: number } | { k: 'error'; message: string };

// làm tròn xuống như trình phát video, để "dài 0:30" khớp với thời lượng trình phát hiện
function fmtTime(s: number) {
    const t = Math.max(0, Math.floor(s));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

function fmtSize(bytes: number) {
    return bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

/** tên tệp không dấu: "Hình chóp S.ABCD" → hinh-chop-s-abcd */
function slug(s: string) {
    return (
        s
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 60) || 'hinh'
    );
}

export default function VideoDialog({ onClose }: { onClose: () => void }) {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const display = useApp((s) => s.display);
    const dark = useApp((s) => s.theme === 'dark');
    const cam = useApp((s) => s.cam);
    const support = useMemo(() => videoSupport(), []);

    const [aspect, setAspect] = useState<Aspect>(() => (window.innerWidth < 700 ? 'portrait' : 'landscape'));
    const [quality, setQuality] = useState<720 | 1080>(720);
    const [phase, setPhase] = useState<Phase>({ k: 'setup' });
    const [comp, setComp] = useState<VideoComposer | null>(null);
    const preview = useRef<HTMLCanvasElement>(null);
    const abort = useRef<AbortController | null>(null);

    // bộ dựng khung hình theo khổ đã chọn (đổi khổ thì dựng lại)
    useEffect(() => {
        const c = new VideoComposer({ doc, computed, display, dark, cam }, aspect, quality);
        let live = true;
        void c.ready().then(() => live && setComp(c));
        return () => {
            live = false;
            c.dispose();
            setComp(null);
        };
    }, [doc, computed, display, dark, cam, aspect, quality]);

    // ảnh xem trước: lúc đã hiện kết quả câu hỏi đầu tiên; không có kết quả nào (chưa có phép đo, hoặc bài Thử sức còn ẩn
    // đáp số) thì cuối cảnh dựng hình cuối cùng, khi hình đã đủ
    useEffect(() => {
        const cv = preview.current;
        if (!comp || !cv || phase.k !== 'setup') return;
        cv.width = comp.width;
        cv.height = comp.height;
        const q = comp.shots.findIndex((s) => s.resultAt != null);
        const last = Math.max(0, comp.shots.length - (comp.shots.at(-1)?.key === 'summary' ? 2 : 1));
        const T = q >= 0 ? comp.starts[q] + (comp.shots[q].resultAt ?? 0) + 1 : comp.shots[last] ? comp.starts[last] + comp.shots[last].dur - 0.2 : 0;
        comp.draw(cv.getContext('2d', { alpha: false })!, T);
    }, [comp, phase.k]);

    useEffect(() => () => abort.current?.abort(), []);
    useEffect(() => {
        return () => {
            if (phase.k === 'done') URL.revokeObjectURL(phase.url);
        };
    }, [phase]);

    const start = async () => {
        if (!comp) return;
        const ac = new AbortController();
        abort.current = ac;
        const started = performance.now();
        setPhase({ k: 'work', done: 0, started });
        const cv = preview.current;
        let lastShown = 0;
        try {
            const file = await encodeVideo(comp, {
                fps: FPS,
                signal: ac.signal,
                onProgress: (done) => {
                    const now = performance.now();
                    if (now - lastShown < 120 && done < 1) return;
                    lastShown = now;
                    setPhase({ k: 'work', done, started });
                    // cho xem khung hình đang dựng
                    if (cv) {
                        cv.width = comp.width;
                        cv.height = comp.height;
                        comp.draw(cv.getContext('2d', { alpha: false })!, done * comp.duration);
                    }
                }
            });
            setPhase({ k: 'done', file, url: URL.createObjectURL(file.blob), secs: (performance.now() - started) / 1000 });
        } catch (e) {
            if ((e as DOMException)?.name === 'AbortError') setPhase({ k: 'setup' });
            else setPhase({ k: 'error', message: (e as Error)?.message || 'Không dựng được video' });
        } finally {
            abort.current = null;
        }
    };

    const fileName = (f: VideoFile) => `${slug(doc.name)}-trinh-chieu.${f.ext}`;
    const canShare = (f: VideoFile) => {
        try {
            return !!navigator.canShare?.({ files: [new File([f.blob], fileName(f), { type: f.blob.type })] });
        } catch {
            return false;
        }
    };
    const share = async (f: VideoFile) => {
        try {
            await navigator.share({ files: [new File([f.blob], fileName(f), { type: f.blob.type })], title: doc.name, text: `Lời giải: ${doc.name} — dựng bằng MASTER GEOMETRY 3D` });
        } catch {
            /* người dùng đóng bảng chia sẻ */
        }
    };

    const close = () => {
        abort.current?.abort();
        onClose();
    };
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                close();
            } else if (e.key !== 'Tab') e.stopPropagation();
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const working = phase.k === 'work';
    const duration = comp?.duration ?? 0;
    const remaining = phase.k === 'work' && phase.done > 0.03 ? ((performance.now() - phase.started) / 1000 / phase.done) * (1 - phase.done) : null;
    // ước lượng theo tốc độ bit trần (encode.ts); mã hóa theo chất lượng cố định thì thường nhỏ hơn
    const estimate = (duration * (quality === 1080 ? 3e6 : 1.6e6)) / 8;

    return (
        <div className="video-backdrop" onPointerDown={(e) => e.target === e.currentTarget && !working && close()}>
            <div className={`video-dialog ${aspect}`} role="dialog" aria-modal="true" aria-labelledby="video-title">
                <header>
                    <Icon name="film" size={20} />
                    <h2 id="video-title">Tải video trình chiếu</h2>
                    <button className="icon-btn" onClick={close} aria-label="Đóng" title="Đóng (Esc)">
                        <Icon name="x" />
                    </button>
                </header>

                {!support ? (
                    <p className="video-note warn">Trình duyệt này chưa hỗ trợ dựng video. Hãy mở bằng Chrome, Edge hoặc Safari bản mới (iOS 16.4 trở lên).</p>
                ) : (
                    <>
                        <div className="video-body">
                            <div className={`video-preview ${aspect}`}>
                                {phase.k === 'done' ? (
                                    <video src={phase.url} controls playsInline aria-label="Video vừa dựng" />
                                ) : (
                                    <>
                                        <canvas ref={preview} aria-label="Xem trước khung hình" role="img" />
                                        {!comp && <span className="video-loading">Đang chuẩn bị…</span>}
                                    </>
                                )}
                            </div>

                            <div className="video-side">
                                {phase.k === 'setup' && (
                                    <>
                                        <div className="video-label">Khổ video</div>
                                        <div className="video-choices" role="radiogroup" aria-label="Khổ video">
                                            <button role="radio" aria-checked={aspect === 'landscape'} className={aspect === 'landscape' ? 'on' : ''} onClick={() => setAspect('landscape')}>
                                                <Icon name="monitor" size={18} />
                                                <b>Ngang 16:9</b>
                                                <span>Máy chiếu, YouTube</span>
                                            </button>
                                            <button role="radio" aria-checked={aspect === 'portrait'} className={aspect === 'portrait' ? 'on' : ''} onClick={() => setAspect('portrait')}>
                                                <Icon name="smartphone" size={18} />
                                                <b>Dọc 9:16</b>
                                                <span>TikTok, Reels, Zalo</span>
                                            </button>
                                        </div>
                                        <div className="video-label">Độ nét</div>
                                        <div className="seg" role="radiogroup" aria-label="Độ nét">
                                            <button role="radio" aria-checked={quality === 720} className={quality === 720 ? 'on' : ''} onClick={() => setQuality(720)}>
                                                HD 720p
                                            </button>
                                            <button role="radio" aria-checked={quality === 1080} className={quality === 1080 ? 'on' : ''} onClick={() => setQuality(1080)}>
                                                Full HD 1080p
                                            </button>
                                        </div>
                                        <p className="video-note">
                                            {comp ? (
                                                <>
                                                    Dài {fmtTime(duration)} · {comp.shots.length} cảnh · không có tiếng · khoảng {fmtSize(estimate)}.
                                                </>
                                            ) : (
                                                'Đang chuẩn bị…'
                                            )}
                                            <br />
                                            Video được dựng ngay trên máy này, không tải lên máy chủ nào.
                                        </p>
                                        <button className="btn primary video-go" onClick={start} disabled={!comp}>
                                            <Icon name="clapperboard" size={17} /> Tạo video
                                        </button>
                                    </>
                                )}

                                {phase.k === 'work' && (
                                    <>
                                        <div className="video-label">Đang dựng video</div>
                                        <div className="video-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(phase.done * 100)} aria-label="Tiến độ dựng video">
                                            <span style={{ width: `${(phase.done * 100).toFixed(1)}%` }} />
                                        </div>
                                        <p className="video-note">
                                            <b>{Math.round(phase.done * 100)}%</b> · khung {Math.round(phase.done * Math.ceil(duration * FPS))}/{Math.ceil(duration * FPS)}
                                            {remaining != null && <> · còn khoảng {fmtTime(remaining)}</>}
                                            <br />
                                            {videoSupport() === 'recorder' ? 'Trình duyệt này chỉ ghi được theo thời gian thực — hãy giữ trang này mở.' : 'Giữ trang này mở cho tới khi xong.'}
                                        </p>
                                        <button className="btn" onClick={() => abort.current?.abort()}>
                                            <Icon name="x" size={16} /> Huỷ
                                        </button>
                                    </>
                                )}

                                {phase.k === 'done' && (
                                    <>
                                        <div className="video-label ok">
                                            <Icon name="check" size={15} /> Xong!
                                        </div>
                                        <p className="video-note">
                                            {phase.file.ext.toUpperCase()} · {fmtSize(phase.file.blob.size)} · dài {fmtTime(duration)} · dựng trong {fmtTime(phase.secs)}.
                                        </p>
                                        <a className="btn primary video-go" href={phase.url} download={fileName(phase.file)}>
                                            <Icon name="download" size={17} /> Tải xuống
                                        </a>
                                        {canShare(phase.file) && (
                                            <button className="btn" onClick={() => void share(phase.file)}>
                                                <Icon name="share-2" size={16} /> Chia sẻ…
                                            </button>
                                        )}
                                        <button className="btn ghost" onClick={() => setPhase({ k: 'setup' })}>
                                            <Icon name="rotate-ccw" size={16} /> Dựng lại khổ khác
                                        </button>
                                    </>
                                )}

                                {phase.k === 'error' && (
                                    <>
                                        <p className="video-note warn">{phase.message}</p>
                                        <button className="btn" onClick={() => setPhase({ k: 'setup' })}>
                                            <Icon name="rotate-ccw" size={16} /> Thử lại
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
