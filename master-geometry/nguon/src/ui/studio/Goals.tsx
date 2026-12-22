// Mệnh đề đúng/sai và điều cần chứng minh của đề, kiểm tra ngay trên hình (kéo đỉnh, đổi số liệu thì kết luận đổi theo).

import { useMemo } from 'react';
import type { Id } from '../../geometry-core/types';
import { listGoals, type Goal } from '../../relations/goals';
import { getApp, useApp } from '../../store/store';
import { Icon } from '../icons';
import { RichText } from '../Katex';
import { Section } from './common';

export function useGoals(): Goal[] {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    return useMemo(() => listGoals(doc, computed), [doc, computed]);
}

export function GoalSections() {
    const goals = useGoals();
    const claims = goals.filter((g) => g.claim);
    const proofs = goals.filter((g) => !g.claim);
    return (
        <>
            {claims.length > 0 && (
                <Section
                    title="Mệnh đề đúng hay sai"
                    right={
                        <span className="muted" style={{ fontSize: 12.5 }}>
                            {claims.filter((g) => g.verdict === 'true').length}/{claims.length} đúng
                        </span>
                    }
                >
                    {claims.map((g, i) => (
                        <GoalRow key={i} g={g} />
                    ))}
                </Section>
            )}
            {proofs.length > 0 && (
                <Section title="Cần chứng minh">
                    {proofs.map((g, i) => (
                        <GoalRow key={i} g={g} />
                    ))}
                    <p className="hint" style={{ margin: '8px 0 0' }}>
                        Ứng dụng kiểm tra bằng tọa độ trên hình; bài làm vẫn cần lập luận chứng minh.
                    </p>
                </Section>
            )}
        </>
    );
}

function GoalRow({ g }: { g: Goal }) {
    const objects = useApp((s) => s.doc.objects);
    const how = g.measures.find((id) => objects[id]);
    const show = (id: Id) => {
        const st = getApp();
        st.select([id]);
        st.setRightTab('inspector');
    };
    return (
        <div className="goal">
            {g.label && <b>{g.label})</b>}
            <div>
                <RichText text={g.text} />
                {(g.why || how) && (
                    <div className="why">
                        {g.why && <RichText text={g.why[0].toUpperCase() + g.why.slice(1)} />}
                        {how && (
                            <button className="link-btn" onClick={() => show(how)}>
                                <Icon name="list-ordered" size={13} /> Cách tính
                            </button>
                        )}
                    </div>
                )}
            </div>
            <span className={`badge ${g.tone}`}>
                <Icon name={g.icon} size={12} /> {g.word}
            </span>
        </div>
    );
}
