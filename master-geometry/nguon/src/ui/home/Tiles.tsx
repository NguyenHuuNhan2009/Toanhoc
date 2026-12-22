// Thẻ hình của thư viện và thẻ bài VD–VDC: một mặt nền liền, cùng màu với khối kính trên thẻ.

import { memo, type CSSProperties } from 'react';
import { TOPICS, type BankItem } from '../../problems/bank';
import { bankStatus, resumeProjectId, type BankRecord } from '../../problems/progress';
import { bankCategory } from '../../renderer-2d/thumb';
import { CATEGORY_HUE, type CatalogEntry } from '../../solids/catalog';
import { openBankItem, openTemplate } from '../../store/actions';
import { Icon } from '../icons';
import { Notation } from '../Notation';
import { useTile } from './tile';

export const hueStyle = (hue: string) => ({ '--hue': hue }) as CSSProperties;

export const SolidTile = memo(function SolidTile({ e, dark, i }: { e: CatalogEntry; dark: boolean; i: number }) {
    const { ref, svg, hover } = useTile(e, dark, i);
    return (
        <button className="card" style={hueStyle(CATEGORY_HUE[e.category])} onClick={() => openTemplate({ ...e, axes: e.axes })} aria-label={`Mở ${e.title}`} {...hover}>
            <div className="thumb" ref={ref} dangerouslySetInnerHTML={{ __html: svg }} />
            <div className="meta">
                <span className="title">{e.title}</span>
                <span className="sub">
                    <Notation text={e.subtitle} />
                </span>
            </div>
        </button>
    );
});

export const BankTile = memo(function BankTile({ b, dark, i, rec }: { b: BankItem; dark: boolean; i: number; rec?: BankRecord }) {
    const { ref, svg, hover } = useTile(b, dark, i);
    const status = bankStatus(rec);
    const resume = !!resumeProjectId(rec);
    const note = status === 'done' ? ' (đã giải)' : status === 'progress' && rec ? ` (đã giải ${rec.best}/${rec.total} câu)` : status === 'peeked' ? ' (đã xem lời giải)' : '';
    const verb = status === 'done' ? 'Làm lại bài' : resume ? 'Làm tiếp bài' : 'Làm bài';
    return (
        <button className={`card bank-card ${status}`} style={hueStyle(CATEGORY_HUE[bankCategory(b)])} onClick={() => void openBankItem(b)} aria-label={`${verb}: ${b.title}${note}`} {...hover}>
            <div className="thumb" ref={ref} dangerouslySetInnerHTML={{ __html: svg }} />
            <span className={`lvl ${b.level === 'VDC' ? 'vdc' : 'vd'}`} title={b.level === 'VDC' ? 'Vận dụng cao' : 'Vận dụng'}>
                {b.level}
            </span>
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
            <div className="meta">
                <span className="title">{b.title}</span>
                <span className="stmt">
                    <Notation text={b.statement} />
                </span>
                <span className="foot">
                    <span className="topics">{b.topics.map((t) => TOPICS.find((x) => x.key === t)?.label).join(' · ')}</span>
                    <b className="go">
                        {status === 'done' ? 'Làm lại' : resume ? 'Làm tiếp' : 'Thử sức'} <Icon name="arrow-right" size={14} />
                    </b>
                </span>
            </div>
        </button>
    );
});
