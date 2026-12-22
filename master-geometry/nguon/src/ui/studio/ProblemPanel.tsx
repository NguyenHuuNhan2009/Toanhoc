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
                            <Icon name="pencil" size={14} /> Sửa & dựng lại
                        </button>
                    }
                >
                    <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{doc.problem}</p>
                </Section>
            ) : (
                <Section title="Đề bài">
                    <p className="hint" style={{ marginTop: 0 }}>
                        Dự án này không dựng từ đề bài. Dán một đề tiếng Việt để trợ lý đọc dữ kiện và dựng hình mới (dự án hiện tại vẫn được giữ trong danh sách dự án).
                    </p>
                    <button className="btn sm primary" onClick={() => setOpen('')}>
                        <Icon name="wand-sparkles" size={14} /> Nhập đề bài
                    </button>
                </Section>
            )}
            <GoalSections />
            {facts.length > 0 && (
                <Section title="Dữ kiện đọc được">
                    {facts.map((f, i) => (
                        <div className="fact" key={i}>
                            <Icon className="ic" name={f.text.startsWith('Minh họa') ? 'triangle-alert' : f.text.startsWith('Suy ra') ? 'git-commit-horizontal' : 'circle-check'} size={15} />
                            <RichText text={f.text} />
                        </div>
                    ))}
                </Section>
            )}
            {facts.some((f) => f.text.startsWith('Minh họa')) && (
                <Section title="Ghi chú">
                    <p className="hint" style={{ marginTop: 0 }}>
                        Dữ kiện <b>Minh họa</b> là giá trị đề chưa cho — hình chỉ để quan sát, không dùng làm kết luận. Đổi tham số ở tab Thuộc tính để khớp đề.
                    </p>
                    <button className="btn sm" onClick={() => st.setRightTab('inspector')}>
                        <Icon name="list-checks" size={14} /> Mở Inspector
                    </button>
                </Section>
            )}
            {open != null && <ProblemDialog initial={open} onClose={() => setOpen(null)} />}
        </>
    );
}
