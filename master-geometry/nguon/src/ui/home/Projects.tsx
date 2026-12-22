// "Dự án của tôi": mọi hình đã mở hoặc dựng, lưu ngay trong trình duyệt này.

import { type ReactNode } from 'react';
import type { ProjectMeta } from '../../persistence/db';
import { CATEGORY_HUE } from '../../solids/catalog';
import { copyProject, openProject, removeProject } from '../../store/actions';
import { Icon } from '../icons';
import { hueStyle } from './Tiles';

const when = (t: number) => {
    const min = Math.round((Date.now() - t) / 60000);
    if (min < 1) return 'vừa xong';
    if (min < 60) return `${min} phút trước`;
    if (min < 60 * 24) return `${Math.round(min / 60)} giờ trước`;
    const d = Math.round(min / 60 / 24);
    return d < 7 ? `${d} ngày trước` : new Date(t).toLocaleDateString('vi-VN');
};

function Start({ icon, title, text, onClick }: { icon: string; title: string; text: string; onClick: () => void }) {
    return (
        <button className="start-card" onClick={onClick}>
            <span className="start-icon">
                <Icon name={icon} size={22} />
            </span>
            <span className="title">{title}</span>
            <span className="sub">{text}</span>
        </button>
    );
}

export function Projects({ items, q, dark, refresh, onBlank, onFile, onBuilder }: { items: ProjectMeta[]; q: string; dark: boolean; refresh: () => void; onBlank: () => void; onFile: () => void; onBuilder: () => void }) {
    const word = q.trim().toLowerCase();
    const list = word ? items.filter((p) => p.name.toLowerCase().includes(word)) : items;
    const tiles: ReactNode[] = list.map((p) => {
        // bản lưu cũ chỉ có hình nền sáng: đặt trên giấy trắng ở cả hai giao diện
        const svg = (dark && p.thumbDark) || p.thumb;
        const old = dark && !p.thumbDark;
        return (
            <article className={`card project-card ${old ? 'on-paper' : ''}`} key={p.id} style={hueStyle(CATEGORY_HUE[p.cat ?? 'coord'])}>
                <button className="cover" onClick={() => void openProject(p.id)} aria-label={`Mở ${p.name}`}>
                    <span className="thumb" dangerouslySetInnerHTML={{ __html: svg ?? '' }} />
                    <span className="meta">
                        <span className="title">{p.name}</span>
                        <span className="sub">Sửa {when(p.updatedAt)}</span>
                    </span>
                </button>
                <span className="card-tools">
                    <button className="icon-btn" title="Nhân bản" aria-label={`Nhân bản ${p.name}`} onClick={() => void copyProject(p.id, refresh)}>
                        <Icon name="copy" size={16} />
                    </button>
                    <button className="icon-btn" title="Xoá" aria-label={`Xoá ${p.name}`} onClick={() => void removeProject(p.id, p.name, refresh)}>
                        <Icon name="trash-2" size={16} />
                    </button>
                </span>
            </article>
        );
    });
    return (
        <>
            <p className="tab-note">{items.length ? 'Tự lưu trong trình duyệt này, không gửi đi đâu. Muốn chuyển sang máy khác, xuất tệp dự án hoặc gửi liên kết.' : 'Chưa có dự án nào. Hình bạn mở hoặc dựng sẽ được lưu ở đây, ngay trong trình duyệt này.'}</p>
            {!word && (
                <div className="start-row">
                    <Start icon="plus" title="Dự án trống" text="Hệ trục Oxyz và lưới, tự dựng từ đầu" onClick={onBlank} />
                    <Start icon="wand-sparkles" title="Smart Builder" text="Chọn đáy, đỉnh, chiều cao từng bước" onClick={onBuilder} />
                    <Start icon="folder-open" title="Mở tệp" text="Tệp dự án .json đã xuất" onClick={onFile} />
                </div>
            )}
            {tiles.length > 0 && <div className="grid-cards">{tiles}</div>}
            {word && !list.length && <p className="tab-note">Không có dự án nào tên “{q.trim()}”.</p>}
        </>
    );
}
