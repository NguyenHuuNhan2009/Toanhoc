// Trang đầu: ô dán đề và một hình chóp xoay được, rồi tới thư viện hình, bài VD–VDC, dự án của tôi.

import { useEffect, useMemo, useRef, useState } from 'react';
import { listProjects, type ProjectMeta } from '../persistence/db';
import { BANK, TOPICS, type BankItem, type Level, type Topic } from '../problems/bank';
import { bankStatus, loadBankRecords, type BankRecord } from '../problems/progress';
import { CATEGORIES, CATEGORY_HUE, searchCatalog, type CatalogCategory } from '../solids/catalog';
import { importJSONText, newBlank, openTemplate } from '../store/actions';
import { useApp } from '../store/store';
import { Brand } from './Brand';
import { Demos } from './home/Demos';
import { Hero, looksLikeProblem } from './home/Hero';
import { Projects } from './home/Projects';
import { BankTile, hueStyle, SolidTile } from './home/Tiles';
import { Icon } from './icons';
import { BuilderDialog, prefetchWhenIdle, ProblemDialog } from './lazy';

type Tab = 'lib' | 'bank' | 'mine';
type BankFilter = Level | Topic | 'all' | 'todo';

const strip = (s: string) =>
    s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');

const BANK_FILTERS: { key: BankFilter; label: string }[] = [{ key: 'all', label: 'Tất cả' }, { key: 'todo', label: 'Chưa giải' }, { key: 'VD', label: 'Vận dụng' }, { key: 'VDC', label: 'Vận dụng cao' }, ...TOPICS];

const savedTab = (): Tab => {
    try {
        const t = sessionStorage.getItem('mg-home-tab');
        return t === 'bank' || t === 'mine' ? t : 'lib';
    } catch {
        return 'lib';
    }
};

/** tiến độ luyện tập: mỗi bài một ô, mức Vận dụng trước, Vận dụng cao sau */
function BankProgress({ records }: { records: Record<string, BankRecord> }) {
    const done = (xs: BankItem[]) => xs.filter((b) => bankStatus(records[b.id]) === 'done').length;
    const groups = (
        [
            ['Vận dụng', 'VD'],
            ['Vận dụng cao', 'VDC']
        ] as const
    ).map(([label, lv]) => ({ label, items: BANK.filter((b) => b.level === lv) }));
    const all = done(BANK);
    return (
        <div className="bank-progress" role="progressbar" aria-label="Số bài đã giải" aria-valuemin={0} aria-valuemax={BANK.length} aria-valuenow={all}>
            <p className="bp-text">
                <b>{all ? `Đã giải ${all}/${BANK.length} bài.` : 'Tự giải, nhập đáp số, được chấm ngay.'}</b> {all ? 'Bí thì mở “Mấu chốt” hoặc xem lời giải từng bước trên hình.' : 'Đáp số được ẩn; bí thì mở “Mấu chốt” hoặc xem lời giải từng bước trên hình.'}
            </p>
            <div className="bp-bars">
                {groups.map((g) => (
                    <div key={g.label} style={{ flexGrow: g.items.length }}>
                        <span className="bp-cells">
                            {g.items.map((b) => (
                                <i key={b.id} className={bankStatus(records[b.id])} title={b.title} />
                            ))}
                        </span>
                        <span className="bp-label">
                            {g.label} {done(g.items)}/{g.items.length}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

export function Home() {
    const dark = useApp((s) => s.theme === 'dark');
    const setTheme = useApp((s) => s.setTheme);
    const [q, setQ] = useState('');
    const [cat, setCat] = useState<CatalogCategory | 'all'>('all');
    const [tab, setTabState] = useState<Tab>(savedTab);
    const setTab = (t: Tab) => {
        setTabState(t);
        try {
            sessionStorage.setItem('mg-home-tab', t);
        } catch {
            /* chế độ riêng tư: bỏ qua */
        }
    };
    const [bf, setBf] = useState<BankFilter>('all');
    // kết quả luyện tập (đọc lại mỗi lần về trang đầu)
    const [records] = useState(loadBankRecords);
    const [mine, setMine] = useState<ProjectMeta[]>([]);
    const [problem, setProblem] = useState<string | null>(null);
    const [builder, setBuilder] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);
    const shelf = useRef<HTMLElement>(null);
    const refresh = () => void listProjects().then(setMine).catch(() => setMine([]));
    useEffect(refresh, []);
    useEffect(prefetchWhenIdle, []);

    const word = looksLikeProblem(q) ? '' : q;
    const items = useMemo(() => searchCatalog(word, word.trim() ? 'all' : cat), [word, cat]);
    const bankItems = useMemo(() => {
        const words = strip(word).split(/\s+/).filter(Boolean);
        return BANK.filter((b) => {
            if (bf === 'VD' || bf === 'VDC') {
                if (b.level !== bf) return false;
            } else if (bf === 'todo') {
                if (bankStatus(records[b.id]) === 'done') return false;
            } else if (bf !== 'all' && !b.topics.includes(bf)) return false;
            const hay = strip(`${b.title} ${b.statement} ${b.topics.map((t) => TOPICS.find((x) => x.key === t)?.label).join(' ')}`);
            return words.every((w) => hay.includes(w));
        });
    }, [word, bf, records]);

    const openFile = () => fileRef.current?.click();
    /** Enter ở ô tìm: chỉ còn một hình thì mở luôn, nhiều hơn thì đưa xuống thư viện */
    const find = () => {
        if (tab !== 'lib') setTab('lib');
        if (items.length === 1) return openTemplate(items[0]);
        shelf.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    const TABS: { key: Tab; label: string; short: string; n: number }[] = [
        { key: 'lib', label: 'Thư viện hình', short: 'Thư viện', n: searchCatalog('', 'all').length },
        { key: 'bank', label: 'Bài VD–VDC', short: 'Bài VD–VDC', n: BANK.length },
        { key: 'mine', label: 'Dự án của tôi', short: 'Dự án', n: mine.length }
    ];

    return (
        <div className="home">
            <header className="topbar wrap">
                <Brand />
                <nav aria-label="Bắt đầu">
                    <button className="btn ghost sm desktop-only" onClick={() => setBuilder(true)}>
                        Smart Builder
                    </button>
                    <button className="btn ghost sm desktop-only" onClick={openFile}>
                        Mở tệp
                    </button>
                    <button className="btn ghost sm desktop-only" onClick={newBlank}>
                        Dự án trống
                    </button>
                    <button className="icon-btn mobile-only" onClick={() => setBuilder(true)} aria-label="Smart Builder" title="Smart Builder">
                        <Icon name="wand-sparkles" />
                    </button>
                    <button className="icon-btn" onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={dark ? 'Giao diện sáng' : 'Giao diện tối'} title={dark ? 'Giao diện sáng' : 'Giao diện tối'}>
                        <Icon name={dark ? 'sun' : 'moon'} />
                    </button>
                </nav>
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
            <main>
                <Hero q={q} setQ={setQ} found={items.length} dark={dark} onProblem={setProblem} onFind={find} />
                <section className="shelf" ref={shelf}>
                    <div className="shelf-head">
                        <div className="wrap">
                            <div className="home-tabs" role="tablist" aria-label="Chọn mục">
                                {TABS.map((t) => (
                                    <button key={t.key} role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'on' : ''} onClick={() => setTab(t.key)}>
                                        <span className="wide">{t.label}</span>
                                        <span className="tight">{t.short}</span> <span className="count">{t.n}</span>
                                    </button>
                                ))}
                            </div>
                            {tab === 'lib' && (
                                <div className="cats" role="group" aria-label="Nhóm hình">
                                    {CATEGORIES.map((c) => (
                                        <button
                                            key={c.key}
                                            className={`chip ${!word.trim() && cat === c.key ? 'on' : ''}`}
                                            aria-pressed={!word.trim() && cat === c.key}
                                            style={c.key === 'all' ? undefined : hueStyle(CATEGORY_HUE[c.key])}
                                            onClick={() => {
                                                setCat(c.key);
                                                if (word.trim()) setQ('');
                                            }}
                                        >
                                            {c.key !== 'all' && <i className="dot" />}
                                            {c.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {tab === 'bank' && (
                                <div className="cats" role="group" aria-label="Lọc bài">
                                    {BANK_FILTERS.map((c) => (
                                        <button key={c.key} className={`chip ${bf === c.key ? 'on' : ''}`} aria-pressed={bf === c.key} onClick={() => setBf(c.key)}>
                                            {c.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="wrap shelf-body">
                        {tab === 'lib' &&
                            (items.length ? (
                                <div className="grid-cards">
                                    {items.map((e, i) => (
                                        <SolidTile key={e.id} e={e} dark={dark} i={i} />
                                    ))}
                                </div>
                            ) : (
                                <div className="empty">
                                    <p>Không có hình nào khớp với “{q.trim()}”.</p>
                                    <button className="btn sm" onClick={() => setProblem(q)}>
                                        Đọc như một đề bài
                                    </button>
                                    <button className="btn ghost sm" onClick={() => setQ('')}>
                                        Xem cả thư viện
                                    </button>
                                </div>
                            ))}
                        {tab === 'bank' && (
                            <>
                                <BankProgress records={records} />
                                {bankItems.length ? (
                                    <div className="grid-cards bank-grid">
                                        {bankItems.map((b, i) => (
                                            <BankTile key={b.id} b={b} dark={dark} i={i} rec={records[b.id]} />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="empty">
                                        <p>{bf === 'todo' && !word.trim() ? 'Bạn đã giải hết các bài. Tuyệt vời!' : 'Không có bài nào phù hợp.'}</p>
                                        <button className="btn sm" onClick={() => (setBf('all'), setQ(''))}>
                                            Xem tất cả bài
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                        {tab === 'mine' && <Projects items={mine} q={word} dark={dark} refresh={refresh} onBlank={newBlank} onFile={openFile} onBuilder={() => setBuilder(true)} />}
                    </div>
                </section>
                <Demos dark={dark} />
            </main>
            <footer className="footer">
                <div className="wrap">
                    <p>Every solid. Every relation. Every dimension.</p>
                    <span>
                        MASTER GEOMETRY 3D · <a href="../">Trang dự án của Nguyễn Hữu Nhân</a>
                    </span>
                </div>
            </footer>
            {problem != null && <ProblemDialog initial={problem} onClose={() => setProblem(null)} />}
            {builder && <BuilderDialog onClose={() => setBuilder(false)} />}
        </div>
    );
}
