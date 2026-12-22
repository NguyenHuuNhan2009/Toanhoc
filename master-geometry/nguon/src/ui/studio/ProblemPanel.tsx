// Tab Đề bài: đề gốc của dự án (nếu dựng từ trợ lý) và dữ kiện đề; mở trợ lý nhập đề mới.

import { useState } from 'react';
import { getApp, useApp } from '../../store/store';
import { Icon } from '../icons';
import { RichText } from '../Katex';
import { ProblemDialog } from '../ProblemDialog';
import { Section } from './common';
import { ExercisePanel } from './ExercisePanel';
import { GoalSections } from './Goals';

export function ProblemPanel() {
    const doc = useApp((s) => s.doc);
    const [open, setOpen] = useState<string | null>(null);
    const facts = doc.facts.filter((f) => f.source === 'problem' && !f.goal);
    const st = getApp();
    if (doc.exercise) return <ExercisePanel />;
    return (
        <>
            {doc.problem ? (
                <Section
                    title="Đề bài"
                    right={
                        <button className="btn sm" onClick={() => setOpen(doc.problem ?? '')}>
                            <Icon name="pencil" size={15} /> Sửa đề
                        </button>
                    }
                >
                    <p className="ex-statement">{doc.problem}</p>
                </Section>
            ) : (
                <div className="empty-state">
                    <span className="swatch">
                        <Icon name="file-text" size={22} />
                    </span>
                    <b>Dự án này chưa có đề bài</b>
                    <p>Dán một đề tiếng Việt, ứng dụng đọc dữ kiện rồi dựng hình thành dự án mới. Hình đang mở vẫn được giữ lại.</p>
                    <button className="btn primary" style={{ marginTop: 10 }} onClick={() => setOpen('')}>
                        <Icon name="wand-sparkles" size={17} /> Nhập đề bài
                    </button>
                </div>
            )}
            <GoalSections />
            {facts.length > 0 && (
                <Section title="Dữ kiện đọc được">
                    {facts.map((f, i) => (
                        <div className="fact" key={i}>
                            <Icon className={`ic ${f.text.startsWith('Minh họa') ? 'warn' : f.text.startsWith('Suy ra') ? '' : 'ok'}`} name={f.text.startsWith('Minh họa') ? 'triangle-alert' : f.text.startsWith('Suy ra') ? 'git-commit-horizontal' : 'circle-check'} size={17} />
                            <RichText text={f.text} />
                        </div>
                    ))}
                </Section>
            )}
            {facts.some((f) => f.text.startsWith('Minh họa')) && (
                <Section title="Ghi chú">
                    <p className="hint" style={{ marginTop: 0 }}>
                        Dữ kiện <b>Minh họa</b> là giá trị đề chưa cho: hình chỉ để quan sát, không dùng làm kết luận. Đổi số đo trong bảng Thuộc tính cho khớp đề.
                    </p>
                    <div className="btn-row">
                        <button className="btn sm" onClick={() => st.setRightTab('props')}>
                            <Icon name="sliders-horizontal" size={15} /> Mở Thuộc tính
                        </button>
                    </div>
                </Section>
            )}
            {open != null && <ProblemDialog initial={open} onClose={() => setOpen(null)} />}
        </>
    );
}
