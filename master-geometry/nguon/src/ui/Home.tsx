// Trang đầu: thư viện hình xuất hiện ngay (thẻ hình kiểu sách giáo khoa), ô tìm / dán đề,
// dự án gần đây, giới thiệu ngắn tính năng.

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { listProjects, type ProjectMeta } from '../persistence/db';
import { bankThumbSvg, peekBankThumb, peekThumb, thumbSvg } from '../renderer-2d/thumb';
import { BANK, TOPICS, type BankItem, type Level, type Topic } from '../problems/bank';
import { bankStatus, loadBankRecords, resumeProjectId, type BankRecord } from '../problems/progress';
import { CATEGORIES, searchCatalog, type CatalogCategory, type CatalogEntry } from '../solids/catalog';
import { copyProject, importJSONText, newBlank, openBankItem, openProject, openTemplate, removeProject } from '../store/actions';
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

/** vẽ hình xem trước khi thẻ sắp hiện trên màn hình (vài thẻ đầu vẽ ngay) */
function useLazyThumb(eager: boolean, peek: () => string | undefined, draw: () => string, deps: unknown[]) {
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
        if (!near || peek()) return;
        let live = true;
        queueThumb(() => {
            if (!live) return;
            draw();
            redraw((x) => x + 1);
        });
        return () => {
            live = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [near, ...deps]);
    return { ref, svg: peek() ?? (eager ? draw() : '') };
}

const strip = (s: string) =>
    s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');

const BankCard = memo(function BankCard({ b, dark, i, rec }: { b: BankItem; dark: boolean; i: number; rec?: BankRecord }) {
    const { ref, svg } = useLazyThumb(i < EAGER_THUMBS, () => peekBankThumb(b, dark), () => bankThumbSvg(b, dark), [b, dark]);
    const status = bankStatus(rec);
    const resume = !!resumeProjectId(rec);
    const note = status === 'done' ? ' (đã giải)' : status === 'progress' && rec ? ` (đã giải ${rec.best}/${rec.total} câu)` : status === 'peeked' ? ' (đã xem lời giải)' : '';
    const verb = status === 'done' ? 'Làm lại bài' : resume ? 'Làm tiếp bài' : 'Làm bài';
    return (
        <button className={`card bank-card ${status}`} style={{ animationDelay: `${Math.min(i, 12) * 28}ms` }} onClick={() => void openBankItem(b)} aria-label={`${verb}: ${b.title}${note}`}>
            <div className="thumb" ref={ref} dangerouslySetInnerHTML={{ __html: svg }} />
            <span className={`lvl ${b.level === 'VDC' ? 'vdc' : 'vd'}`}>{b.level}</span>
            <div className="meta">
                <div className="title">{b.title}</div>
                <p className="stmt">{b.statement}</p>
                <div className="ex-tags">
                    {status !== 'new' && rec && (
                        <span className={`solved ${status}`} aria-hidden="true">
                            {status === 'done' ? (
                                <>
                                    <Icon name="check" size={13} strokeWidth={2.6} /> Đã giải
                                </>
                            ) : status === 'progress' ? (
                                `Đang làm ${rec.best}/${rec.total}`
                            ) : (
                                'Đã xem lời giải'
                            )}
                        </span>
                    )}
                    {b.topics.map((t) => (
                        <span key={t} className="topic">
                            {TOPICS.find((x) => x.key === t)?.label}
                        </span>
                    ))}
                </div>
            </div>
            <span className="open-pill btn sm primary" aria-hidden="true">
                {status === 'done' ? 'Làm lại' : resume ? 'Làm tiếp' : 'Thử sức'} <Icon name="arrow-right" size={14} />
            </span>
        </button>
    );
});

const Card = memo(function Card({ e, dark, i }: { e: CatalogEntry; dark: boolean; i: number }) {
    const { ref, svg } = useLazyThumb(i < EAGER_THUMBS, () => peekThumb(e, dark), () => thumbSvg(e, dark), [e, dark]);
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
    { icon: 'target', title: 'Bài VD–VDC, tự chấm', text: `${BANK.length} mô hình hay gặp trong đề thi: tự nhập đáp số (căn, phân số, độ, tan φ…) và được chấm ngay, có mấu chốt và lời giải từng bước.` },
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
    const [tab, setTabState] = useState<'lib' | 'bank'>(() => (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('mg-home-tab') === 'bank' ? 'bank' : 'lib'));
    const setTab = (t: 'lib' | 'bank') => {
        setTabState(t);
        try {
            sessionStorage.setItem('mg-home-tab', t);
        } catch {
            /* chế độ riêng tư: bỏ qua */
        }
    };
    const [bf, setBf] = useState<Level | Topic | 'all' | 'todo'>('all');
    // kết quả luyện tập (đọc lại mỗi lần về trang đầu)
    const [records] = useState(loadBankRecords);
    const [recent, setRecent] = useState<ProjectMeta[]>([]);
    const [problem, setProblem] = useState<string | null>(null);
    const [builder, setBuilder] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);
    const items = useMemo(() => searchCatalog(looksLikeProblem(q) ? '' : q, cat), [q, cat]);
    const refresh = () => void listProjects().then(setRecent).catch(() => setRecent([]));
    useEffect(refresh, []);
    useEffect(prefetchWhenIdle, []);
    const isProblem = looksLikeProblem(q);
    const bankItems = useMemo(() => {
        const words = strip(isProblem ? '' : q).split(/\s+/).filter(Boolean);
        return BANK.filter((b) => {
            if (bf === 'VD' || bf === 'VDC') {
                if (b.level !== bf) return false;
            } else if (bf === 'todo') {
                if (bankStatus(records[b.id]) === 'done') return false;
            } else if (bf !== 'all' && !b.topics.includes(bf)) return false;
            const hay = strip(`${b.title} ${b.statement} ${b.topics.map((t) => TOPICS.find((x) => x.key === t)?.label).join(' ')}`);
            return words.every((w) => hay.includes(w));
        });
    }, [q, bf, isProblem, records]);
    const doneOf = (xs: BankItem[]) => xs.filter((b) => bankStatus(records[b.id]) === 'done').length;
    const bankDone = doneOf(BANK);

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
                        else if (tab === 'bank' && bankItems.length === 1) void openBankItem(bankItems[0]);
                        else if (tab === 'lib' && items.length === 1) openTemplate(items[0]);
                    }}
                >
                    <Icon name={isProblem ? 'wand-sparkles' : 'search'} className="muted" />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'bank' ? 'Tìm bài (mặt cầu, khoảng cách, lăng trụ…) hoặc dán đề bài' : 'Tìm hình (chóp, lăng trụ, nón…) hoặc dán đề bài để dựng tự động'} aria-label="Tìm hình hoặc dán đề bài" />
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
                <div className="home-tabs" role="tablist" aria-label="Chọn mục">
                    <button role="tab" aria-selected={tab === 'lib'} className={tab === 'lib' ? 'on' : ''} onClick={() => setTab('lib')}>
                        <Icon name="shapes" size={16} /> Thư viện hình <span className="count">{searchCatalog('', 'all').length}</span>
                    </button>
                    <button role="tab" aria-selected={tab === 'bank'} className={tab === 'bank' ? 'on' : ''} onClick={() => setTab('bank')}>
                        <Icon name="target" size={16} /> Bài VD–VDC <span className="count">{BANK.length}</span>
                    </button>
                </div>
                {tab === 'lib' ? (
                    <>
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
                    </>
                ) : (
                    <>
                        <p className="bank-intro">
                            Các mô hình hay gặp trong đề thi THPT ở mức <b>vận dụng</b> và <b>vận dụng cao</b>. Mở một bài để <b>tự giải</b>: nhập đáp số và được chấm ngay; bí thì mở “Mấu chốt” hoặc xem lời giải từng bước trên hình 3D.
                        </p>
                        <div className="bank-progress">
                            <div className="bp-text">
                                {bankDone ? (
                                    <>
                                        <Icon name="trophy" size={16} /> <b>Đã giải {bankDone}/{BANK.length} bài</b>
                                        <span>
                                            · Vận dụng {doneOf(BANK.filter((b) => b.level === 'VD'))}/{BANK.filter((b) => b.level === 'VD').length} · Vận dụng cao {doneOf(BANK.filter((b) => b.level === 'VDC'))}/{BANK.filter((b) => b.level === 'VDC').length}
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <Icon name="target" size={16} /> <b>Chưa giải bài nào</b>
                                        <span>· bắt đầu với một bài Vận dụng nhé</span>
                                    </>
                                )}
                            </div>
                            <div className="bp-bar" role="progressbar" aria-label="Số bài đã giải" aria-valuemin={0} aria-valuemax={BANK.length} aria-valuenow={bankDone}>
                                <span style={{ width: `${(bankDone / BANK.length) * 100}%` }} />
                            </div>
                        </div>
                        <nav className="cats" aria-label="Lọc bài">
                            {(
                                [
                                    { key: 'all', label: 'Tất cả' },
                                    { key: 'todo', label: 'Chưa giải' },
                                    { key: 'VD', label: 'Vận dụng' },
                                    { key: 'VDC', label: 'Vận dụng cao' },
                                    ...TOPICS
                                ] as { key: Level | Topic | 'all' | 'todo'; label: string }[]
                            ).map((c) => (
                                <button key={c.key} className={`chip ${bf === c.key ? 'on' : ''}`} onClick={() => setBf(c.key)}>
                                    {c.label}
                                </button>
                            ))}
                        </nav>
                        {bankItems.length ? (
                            <div className="grid-cards">
                                {bankItems.map((b, i) => (
                                    <BankCard key={b.id} b={b} dark={dark} i={i} rec={records[b.id]} />
                                ))}
                            </div>
                        ) : (
                            <div className="group" style={{ textAlign: 'center', padding: 24 }}>
                                <p style={{ margin: 0 }}>{bf === 'todo' && !q ? 'Bạn đã giải hết các bài — tuyệt vời!' : 'Không có bài phù hợp.'}</p>
                                <button className="btn sm" style={{ marginTop: 10 }} onClick={() => (setBf('all'), setQ(''))}>
                                    Xem tất cả bài
                                </button>
                            </div>
                        )}
                    </>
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
