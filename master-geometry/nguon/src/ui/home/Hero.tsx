// Phần đầu trang: khẩu hiệu, ô dán đề / tìm hình, và một hình chóp dựng bằng chính lõi hình học, kéo để xoay.

import { useCallback, useLayoutEffect, useRef } from 'react';
import { QUICK_EXAMPLES } from '../../natural-language/examples';
import { openDoc } from '../../store/actions';
import { getApp } from '../../store/store';
import { Icon } from '../icons';
import { LiveFigure } from '../LiveFigure';
import { heroDoc, heroFigure } from './figures';

/** đủ dài hoặc có từ của đề toán thì coi là đề bài; còn lại là từ khoá tìm hình */
export const looksLikeProblem = (s: string) => s.trim().length > 28 || /\b(cho|tinh|tính|goi|gọi|biet|biết)\b/i.test(s);

export function Hero({ q, setQ, found, dark, onProblem, onFind }: { q: string; setQ: (s: string) => void; found: number; dark: boolean; onProblem: (text: string) => void; onFind: () => void }) {
    const box = useRef<HTMLTextAreaElement>(null);
    const word = q.trim() !== '' && !looksLikeProblem(q);
    const build = useCallback((w: number, h: number) => heroFigure(w, h, dark), [dark]);
    // ô nhập cao dần theo đề
    useLayoutEffect(() => {
        const el = box.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.min(132, el.scrollHeight)}px`;
    }, [q]);
    const submit = () => (word ? onFind() : onProblem(q));
    return (
        <section className="hero">
            <div className="wrap hero-grid">
                <h1>
                    Không chỉ nhìn hình — <span>hãy tương tác với hình.</span>
                </h1>
                <p className="lead">Dán một đề hình học không gian: hình dựng ngay, xoay được, kéo được, có lời giải từng bước.</p>
                <form
                    className="ask"
                    onSubmit={(e) => {
                        e.preventDefault();
                        submit();
                    }}
                >
                    <textarea
                        ref={box}
                        rows={1}
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        onPaste={(e) => {
                            // dán cả một đề: mở luôn phần đọc đề
                            const t = e.clipboardData.getData('text');
                            if (q.trim() || !looksLikeProblem(t)) return;
                            e.preventDefault();
                            setQ(t);
                            onProblem(t);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                                e.preventDefault();
                                submit();
                            }
                        }}
                        placeholder="Dán đề bài, hoặc gõ tên hình: chóp, nón…"
                        aria-label="Dán đề bài hoặc tìm hình"
                    />
                    {q && (
                        <button type="button" className="icon-btn" onClick={() => (setQ(''), box.current?.focus())} aria-label="Xoá" title="Xoá">
                            <Icon name="x" size={17} />
                        </button>
                    )}
                    <button type="submit" className="btn primary">
                        <Icon name={word ? 'search' : 'pyramid'} size={17} /> {word ? `Xem ${found} hình` : 'Dựng hình'}
                    </button>
                </form>
                <div className="samples">
                    <span>Đề mẫu</span>
                    {QUICK_EXAMPLES.map(([tag, text]) => (
                        <button key={tag} type="button" onClick={() => onProblem(text)}>
                            {tag}
                        </button>
                    ))}
                </div>
                <div className="hero-figure">
                    <LiveFigure build={build} label="Hình chóp S.ABCD đáy hình vuông cạnh a, SA vuông góc với đáy và SA bằng a căn 2: góc giữa SC và đáy bằng 45 độ. Kéo hoặc dùng phím mũi tên để xoay." />
                    <button
                        type="button"
                        className="btn sm glass"
                        onClick={() => {
                            openDoc(heroDoc());
                            getApp().set({ rightTab: 'inspector' });
                        }}
                    >
                        <Icon name="move-3d" size={16} /> Mở hình này
                    </button>
                </div>
            </div>
        </section>
    );
}
