// Trang đầu: thư viện hình xuất hiện ngay (thẻ hình kiểu sách giáo khoa), ô tìm / dán đề,
// dự án gần đây, giới thiệu ngắn tính năng.

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { listProjects, type ProjectMeta } from '../persistence/db';
import { peekThumb, thumbSvg } from '../renderer-2d/thumb';
import { CATEGORIES, searchCatalog, type CatalogCategory, type CatalogEntry } from '../solids/catalog';
import { copyProject, importJSONText, newBlank, openProject, openTemplate, removeProject } from '../store/actions';
import { useApp } from '../store/store';
import { Brand } from './Brand';
import { Icon } from './icons';
import { BuilderDialog, prefetchWhenIdle, ProblemDialog } from './lazy';

const looksLikeProblem = (s: string) => s.trim().length > 28 || /\b(cho|tinh|tính|goi|gọi|biet|biết)\b/i.test(s);

// Hình xem trước được vẽ bằng lõi hình học ngay trên máy: vẽ cả 35 hình một lúc làm điện thoại chậm khựng ~1 giây.
// Vài thẻ đầu vẽ ngay; các thẻ khác chỉ vẽ khi sắp lọt vào màn hình, mỗi khung hình vẽ vài hình.
const EAGER_THUMBS = 4;
const thumbQueue: (() => void)[] = [];
let thumbFrame = 0;
function drainThumbs() {
    const t0 = performance.now();
    while (thumbQueue.length && performance.now() - t0 < 12) thumbQueue.shift()!();
    thumbFrame = thumbQueue.length ? requestAnimationFrame(drainThumbs) : 0;
}
function queueThumb(fn: () => void) {
    thumbQueue.push(fn);
    if (!thumbFrame) thumbFrame = requestAnimationFrame(drainThumbs);
}

const Card = memo(function Card({ e, dark, i }: { e: CatalogEntry; dark: boolean; i: number }) {
    const eager = i < EAGER_THUMBS;
    const ref = useRef<HTMLDivElement>(null);
    const [near, setNear] = useState(eager);
    const [, redraw] = useState(0);
    useEffect(() => {
        const el = ref.current;
        if (near || !el) return;
        if (typeof IntersectionObserver === 'undefined') return setNear(true);
        const io = new IntersectionObserver((es) => es.some((x) => x.isIntersecting) && (setNear(true), io.disconnect()), { rootMargin: '300px 0px' });
        io.observe(el);
        return () => io.disconnect();
    }, [near]);
    useEffect(() => {
        if (!near || peekThumb(e, dark)) return;
        let live = true;
        queueThumb(() => {
            if (!live) return;
            thumbSvg(e, dark);
            redraw((x) => x + 1);
        });
        return () => {
            live = false;
        };
    }, [near, e, dark]);
    const svg = peekThumb(e, dark) ?? (eager ? thumbSvg(e, dark) : '');
    return (
        <button className="card" style={{ animationDelay: `${Math.min(i, 12) * 28}ms` }} onClick={() => openTemplate({ ...e, axes: e.axes })} aria-label={`Mở ${e.title}`}>
            <div className="thumb" ref={ref} dangerouslySetInnerHTML={{ __html: svg }} />
            <div className="meta">
                <div className="title">{e.title}</div>
                <div className="sub">{e.subtitle}</div>
            </div>
            <span className="open-pill btn sm primary" aria-hidden="true">
                Mở <Icon name="arrow-right" size={14} />
            </span>
        </button>
    );
});

function Recent({ items, refresh }: { items: ProjectMeta[]; refresh: () => void }) {
    if (!items.length) return null;
    return (
        <>
            <div className="section-head">
                <h2>Dự án gần đây</h2>
                <span className="muted" style={{ fontSize: 12.5 }}>
                    Lưu tự động trong trình duyệt này
                </span>
            </div>
            <div className="recent-row">
                {items.slice(0, 12).map((p) => (
                    <div className="recent" key={p.id}>
                        <div className="rthumb" onClick={() => void openProject(p.id)} dangerouslySetInnerHTML={{ __html: p.thumb ?? '' }} title={`Mở ${p.name}`} />
                        <div className="rmeta">
                            <div style={{ minWidth: 0, flex: 1, cursor: 'pointer' }} onClick={() => void openProject(p.id)}>
                                <div style={{ fontWeight: 650, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                                <div className="muted" style={{ fontSize: 11.5 }}>
                                    {new Date(p.updatedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })} · {p.objects} đối tượng
                                </div>
                            </div>
                            <button className="icon-btn" title="Nhân bản" aria-label={`Nhân bản ${p.name}`} onClick={() => void copyProject(p.id, refresh)}>
                                <Icon name="copy" size={16} />
                            </button>
                            <button className="icon-btn" title="Xoá" aria-label={`Xoá ${p.name}`} onClick={() => void removeProject(p.id, p.name, refresh)}>
                                <Icon name="trash-2" size={16} />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}

const FEATURES: { icon: string; title: string; text: string }[] = [
    { icon: 'move-3d', title: 'Xoay, kéo, đổi tham số', text: 'Kéo đỉnh S để đổi chiều cao, kéo điểm trên cạnh — mọi quan hệ (trung điểm, vuông góc…) được giữ nguyên.' },
    { icon: 'ruler-dimension-line', title: 'Khoảng cách & góc có lời giải', text: 'Dựng chân đường vuông góc, ký hiệu góc, công thức, các bước thay số và dạng chính xác như √6/6.' },
    { icon: 'scissors-line-dashed', title: 'Thiết diện, cắt, khai triển', text: 'Thiết diện qua ba điểm, cắt khối thành hai phần, khai triển hình chóp – lăng trụ – lập phương có hoạt ảnh.' },
    { icon: 'axis-3d', title: 'Phòng thí nghiệm Oxyz', text: 'Điểm A(t;0;0), mặt phẳng x = k, kéo đùn – quay hình phẳng quanh trục, thiết diện di động song song Oxy.' },
    { icon: 'route', title: 'Quỹ tích', text: 'Quỹ tích theo điều kiện (mặt cầu, mặt trung trực, elipxoit…) và vệt điểm khi một điểm khác di chuyển.' },
    { icon: 'list-checks', title: 'Geometry Inspector', text: 'Phân biệt rõ: đúng do cách dựng · tính từ tọa độ · chỉ gần đúng. Xem lại từng bước dựng.' }
];

export function Home() {
    const dark = useApp((s) => s.theme === 'dark');
    const setTheme = useApp((s) => s.setTheme);
    const [q, setQ] = useState('');
    const [cat, setCat] = useState<CatalogCategory | 'all'>('all');
    const [recent, setRecent] = useState<ProjectMeta[]>([]);
    const [problem, setProblem] = useState<string | null>(null);
    const [builder, setBuilder] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);
    const items = useMemo(() => searchCatalog(looksLikeProblem(q) ? '' : q, cat), [q, cat]);
    const refresh = () => void listProjects().then(setRecent).catch(() => setRecent([]));
    useEffect(refresh, []);
    useEffect(prefetchWhenIdle, []);
    const isProblem = looksLikeProblem(q);

    return (
        <div className="home">
            <header className="topbar glass">
                <Brand />
                <div style={{ flex: 1 }} />
                <button className="btn ghost sm desktop-only" onClick={() => setBuilder(true)}>
                    <Icon name="wand-sparkles" size={16} /> Smart Builder
                </button>
                <button className="btn ghost sm desktop-only" onClick={() => fileRef.current?.click()}>
                    <Icon name="folder-open" size={16} /> Mở tệp
                </button>
                <button className="btn sm desktop-only" onClick={newBlank}>
                    <Icon name="plus" size={16} /> Dự án trống
                </button>
                <button className="icon-btn mobile-only" onClick={() => setBuilder(true)} aria-label="Smart Builder" title="Smart Builder">
                    <Icon name="wand-sparkles" />
                </button>
                <button className="icon-btn mobile-only hide-xs" onClick={newBlank} aria-label="Dự án trống" title="Dự án trống">
                    <Icon name="plus" />
                </button>
                <button className="icon-btn" onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={dark ? 'Giao diện sáng' : 'Giao diện tối'} title={dark ? 'Giao diện sáng' : 'Giao diện tối'}>
                    <Icon name={dark ? 'sun' : 'moon'} />
                </button>
                <input
                    ref={fileRef}
                    type="file"
                    accept=".json,application/json"
                    hidden
                    onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) importJSONText(await f.text());
                        e.target.value = '';
                    }}
                />
            </header>
            <main className="home-main">
                <section className="hero">
                    <div>
                        <h1>
                            Không chỉ nhìn hình — <em>hãy tương tác với hình</em>
                        </h1>
                        <p>Thư viện hình không gian THPT: chọn một hình để xoay, kéo đỉnh, dựng thêm và tính khoảng cách, góc, thể tích — có lời giải.</p>
                    </div>
                    <div className="desktop-only" style={{ display: 'flex', gap: 8 }}>
                        <button className="btn" onClick={() => setProblem('')}>
                            <Icon name="file-text" size={16} /> Nhập đề bài
                        </button>
                    </div>
                </section>
                <form
                    className="askbar"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (isProblem) setProblem(q);
                        else if (items.length === 1) openTemplate(items[0]);
                    }}
                >
                    <Icon name={isProblem ? 'wand-sparkles' : 'search'} className="muted" />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm hình (chóp, lăng trụ, nón…) hoặc dán đề bài để dựng tự động" aria-label="Tìm hình hoặc dán đề bài" />
                    {q && (
                        <button type="button" className="icon-btn" onClick={() => setQ('')} aria-label="Xoá">
                            <Icon name="x" size={16} />
                        </button>
                    )}
                    {isProblem ? (
                        <button type="submit" className="btn primary sm">
                            Dựng từ đề <Icon name="arrow-right" size={14} />
                        </button>
                    ) : (
                        <button type="button" className="btn sm mobile-only" onClick={() => setProblem('')} style={{ display: undefined }}>
                            <Icon name="file-text" size={15} /> Đề bài
                        </button>
                    )}
                </form>
                <nav className="cats" aria-label="Nhóm hình">
                    {CATEGORIES.map((c) => (
                        <button key={c.key} className={`chip ${cat === c.key ? 'on' : ''}`} onClick={() => setCat(c.key)}>
                            {c.label}
                        </button>
                    ))}
                </nav>
                {items.length ? (
                    <div className="grid-cards">
                        {items.map((e, i) => (
                            <Card key={e.id} e={e} dark={dark} i={i} />
                        ))}
                    </div>
                ) : (
                    <div className="group" style={{ textAlign: 'center', padding: 24 }}>
                        <p style={{ margin: 0 }}>Không có hình phù hợp với “{q}”.</p>
                        <button className="btn sm" style={{ marginTop: 10 }} onClick={() => setProblem(q)}>
                            <Icon name="wand-sparkles" size={15} /> Thử đọc như một đề bài
                        </button>
                    </div>
                )}
                <Recent items={recent} refresh={refresh} />
                <div className="section-head">
                    <h2>Làm được gì?</h2>
                </div>
                <div className="feature-strip" style={{ marginTop: 0 }}>
                    {FEATURES.map((f) => (
                        <div className="feature" key={f.title}>
                            <Icon name={f.icon} className="muted" />
                            <h3>{f.title}</h3>
                            <p>{f.text}</p>
                        </div>
                    ))}
                </div>
                <div className="mobile-only" style={{ marginTop: 16 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <button className="btn" onClick={() => setBuilder(true)}>
                            <Icon name="wand-sparkles" size={16} /> Smart Builder
                        </button>
                        <button className="btn" onClick={newBlank}>
                            <Icon name="plus" size={16} /> Dự án trống
                        </button>
                        <button className="btn" onClick={() => fileRef.current?.click()} style={{ gridColumn: '1 / -1', justifyContent: 'center' }}>
                            <Icon name="folder-open" size={16} /> Mở tệp .json
                        </button>
                    </div>
                </div>
            </main>
            <footer className="footer">
                MASTER GEOMETRY 3D · Every solid. Every relation. Every dimension. · <a href="../">Về trang dự án</a>
            </footer>
            {problem != null && <ProblemDialog initial={problem} onClose={() => setProblem(null)} />}
            {builder && <BuilderDialog onClose={() => setBuilder(false)} />}
        </div>
    );
}
