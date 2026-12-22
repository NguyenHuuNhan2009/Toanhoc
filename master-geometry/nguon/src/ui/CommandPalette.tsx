// Hộp lệnh nhanh (Ctrl/⌘ + K): tìm công cụ, khối mẫu, góc nhìn và lệnh — không dấu cũng được.

import { useEffect, useMemo, useRef, useState } from 'react';
import { STANDARD_VIEWS } from '../renderer-2d/camera';
import { CATALOG } from '../solids/catalog';
import { BANK } from '../problems/bank';
import { exportJSON, newBlank, openBankItem, openTemplate } from '../store/actions';
import { getApp, useApp } from '../store/store';
import { TOOLS } from '../tools/tools';
import { Icon } from './icons';
import { Modal } from './Overlays';
import { insertTemplate } from './studio/Toolbar';

interface Cmd {
    id: string;
    label: string;
    hint: string;
    icon: string;
    group: string;
    run: () => void;
}

const norm = (s: string) =>
    s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');

export function CommandPalette() {
    const open = useApp((s) => s.commandOpen);
    const screen = useApp((s) => s.screen);
    const set = useApp((s) => s.set);
    const [q, setQ] = useState('');
    const [i, setI] = useState(0);
    const input = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    // ô nhập tự lấy tiêu điểm khi mở (autoFocus) để không mất ký tự gõ nhanh; xoá chữ khi đóng
    useEffect(() => {
        if (!open) {
            setQ('');
            setI(0);
        }
    }, [open]);

    const cmds = useMemo<Cmd[]>(() => {
        const st = getApp;
        const out: Cmd[] = [];
        if (screen === 'studio') {
            for (const t of TOOLS) out.push({ id: `tool:${t.id}`, label: t.label, hint: t.hint, icon: t.icon, group: 'Công cụ', run: () => st().setTool(t.id) });
            for (const e of CATALOG) out.push({ id: `ins:${e.id}`, label: `Thêm ${e.title}`, hint: e.subtitle, icon: 'plus', group: 'Thêm khối vào dự án', run: () => insertTemplate(e.id) });
            STANDARD_VIEWS.forEach((v, k) =>
                out.push({
                    id: `view:${v.key}`,
                    label: `Góc nhìn: ${v.label}`,
                    hint: `Phím ${k + 1}`,
                    icon: 'scan-eye',
                    group: 'Góc nhìn',
                    run: () => {
                        st().setCam({ yaw: v.yaw, pitch: v.pitch });
                        st().requestFit();
                    }
                })
            );
            out.push(
                { id: 'fit', label: 'Căn khung toàn bộ hình', hint: 'F', icon: 'maximize', group: 'Góc nhìn', run: () => st().requestFit() },
                { id: 'ortho', label: 'Đổi phép chiếu song song / phối cảnh', hint: 'O', icon: 'orbit', group: 'Góc nhìn', run: () => st().setCam({ ortho: !st().cam.ortho }) },
                { id: 'axes', label: 'Bật/tắt trục Oxyz', hint: 'X', icon: 'axis-3d', group: 'Hiển thị', run: () => st().setDisplay({ axes: !st().display.axes }) },
                { id: 'grid', label: 'Bật/tắt lưới', hint: 'G', icon: 'grid-3x3', group: 'Hiển thị', run: () => st().setDisplay({ grid: !st().display.grid }) },
                { id: 'm-sgk', label: 'Hiển thị kiểu SGK', hint: 'Nền trắng, nét đen', icon: 'book-open', group: 'Hiển thị', run: () => st().setDisplay({ mode: 'sgk' }) },
                { id: 'm-glass', label: 'Hiển thị kiểu kính', hint: 'Khối kính màu', icon: 'gem', group: 'Hiển thị', run: () => st().setDisplay({ mode: 'glass' }) },
                { id: 'm-solid', label: 'Hiển thị khối đặc', hint: '', icon: 'box', group: 'Hiển thị', run: () => st().setDisplay({ mode: 'solid' }) },
                { id: 'm-wire', label: 'Hiển thị khung dây', hint: '', icon: 'grid-3x3', group: 'Hiển thị', run: () => st().setDisplay({ mode: 'wire' }) },
                { id: 'png', label: 'Xuất ảnh PNG', hint: '', icon: 'image', group: 'Xuất', run: () => void import('./studio/TopBar').then((m) => m.exportPNG()) },
                { id: 'svg', label: 'Xuất ảnh SVG', hint: '', icon: 'vector-polygon', group: 'Xuất', run: () => void import('./studio/TopBar').then((m) => m.exportSVG()) },
                { id: 'json', label: 'Lưu tệp dự án JSON', hint: '', icon: 'file-json', group: 'Xuất', run: exportJSON },
                { id: 'report', label: 'Báo cáo lời giải (in / PDF)', hint: '', icon: 'printer', group: 'Xuất', run: () => st().go('report') },
                { id: 'present', label: 'Trình chiếu lời giải', hint: 'Hình tự dựng từng bước kèm lời giải', icon: 'presentation', group: 'Xuất', run: () => st().set({ presentOpen: true }) },
                { id: 'share', label: 'Chia sẻ bằng liên kết / mã QR', hint: 'Học sinh quét mã là mở đúng hình', icon: 'qr-code', group: 'Xuất', run: () => st().set({ shareOpen: true }) },
                { id: 'inspector', label: 'Mở bảng Lời giải', hint: '', icon: 'list-checks', group: 'Bảng', run: () => st().setRightTab('inspector') },
                { id: 'axispanel', label: 'Mở bảng Trục Oxyz', hint: '', icon: 'axis-3d', group: 'Bảng', run: () => st().setRightTab('axis') },
                { id: 'locuspanel', label: 'Mở bảng Quỹ tích', hint: '', icon: 'route', group: 'Bảng', run: () => st().setRightTab('locus') },
                { id: 'undo', label: 'Hoàn tác', hint: 'Ctrl Z', icon: 'undo-2', group: 'Chỉnh sửa', run: () => st().undo() },
                { id: 'redo', label: 'Làm lại', hint: 'Ctrl Shift Z', icon: 'redo-2', group: 'Chỉnh sửa', run: () => st().redo() },
                { id: 'home', label: 'Về thư viện hình', hint: '', icon: 'library', group: 'Điều hướng', run: () => st().go('home') }
            );
        } else {
            for (const e of CATALOG) out.push({ id: `open:${e.id}`, label: e.title, hint: e.subtitle, icon: 'box', group: 'Mở hình', run: () => openTemplate(e) });
            for (const b of BANK) out.push({ id: `bank:${b.id}`, label: `Thử sức: ${b.title}`, hint: `Bài ${b.level}`, icon: 'target', group: 'Bài VD–VDC', run: () => void openBankItem(b) });
            out.push({ id: 'blank', label: 'Dự án trống', hint: '', icon: 'plus', group: 'Dự án', run: newBlank });
        }
        out.push(
            { id: 'theme', label: 'Đổi giao diện sáng / tối', hint: '', icon: 'moon', group: 'Giao diện', run: () => st().setTheme(st().theme === 'dark' ? 'light' : 'dark') },
            { id: 'help', label: 'Phím tắt & trợ giúp', hint: '?', icon: 'circle-help', group: 'Giao diện', run: () => st().set({ helpOpen: true }) }
        );
        return out;
    }, [screen]);

    const words = norm(q).split(/\s+/).filter(Boolean);
    const list = cmds.filter((c) => {
        if (!words.length) return !c.id.startsWith('ins:');
        const hay = norm(`${c.label} ${c.hint} ${c.group}`);
        return words.every((w) => hay.includes(w));
    }).slice(0, 60);

    useEffect(() => {
        listRef.current?.querySelector('.cmd-item.on')?.scrollIntoView({ block: 'nearest' });
    }, [i]);

    if (!open) return null;
    const close = () => set({ commandOpen: false });
    const run = (c: Cmd) => {
        close();
        c.run();
    };
    let lastGroup = '';
    return (
        <Modal onClose={close} label="Hộp lệnh nhanh" className="cmdk">
            <div className="cmdk-in">
                <Icon name="search" size={19} />
            <input
                ref={input}
                autoFocus
                value={q}
                placeholder="Tìm lệnh, công cụ, tên hình…"
                onChange={(e) => {
                    setQ(e.target.value);
                    setI(0);
                }}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setI(Math.min(list.length - 1, i + 1));
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setI(Math.max(0, i - 1));
                    } else if (e.key === 'Enter' && list[i]) run(list[i]);
                }}
                aria-label="Tìm lệnh"
            />
                <span className="kbd desktop-only">Esc</span>
            </div>
            <div className="list scroll-y" ref={listRef}>
                {list.length === 0 && <p className="hint">Không có lệnh hay hình nào khớp.</p>}
                {list.map((c, k) => {
                    const head = c.group !== lastGroup ? c.group : null;
                    lastGroup = c.group;
                    return (
                        <div key={c.id}>
                            {head && <div className="cmd-group">{head}</div>}
                            <button className={`cmd-item ${k === i ? 'on' : ''}`} onMouseEnter={() => setI(k)} onClick={() => run(c)}>
                                <Icon name={c.icon} size={18} />
                                <span>{c.label}</span>
                                {c.hint && <small>{c.hint}</small>}
                            </button>
                        </div>
                    );
                })}
            </div>
        </Modal>
    );
}
