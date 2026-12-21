// Coordinate Lab: tọa độ điểm (dạng chính xác), phương trình mặt phẳng, đường thẳng, mặt cầu; vectơ.

import { fmtNum, recognize } from '../../geometry-core/exact';
import { planeEquationLatex } from '../../measurements/measure';
import { fmtName } from '../../renderer-2d/scene';
import { getApp, useApp } from '../../store/store';
import { Tex } from '../Katex';
import { Empty, Section } from './common';

const ex = (x: number) => recognize(x, { mixed: false })?.latex ?? fmtNum(x, 4).replace(',', '{,}');
const nm = (s: string) => fmtName(s).replace(/′/g, "'").replace(/^\((.*)\)$/, '($1)');
const sq = (v: string, c: number) => (Math.abs(c) < 1e-12 ? `${v}^2` : `(${v}${signed(-c)})^2`);
const signed = (x: number, first = false) => {
    const t = ex(Math.abs(x));
    if (first) return x < 0 ? `-${t}` : t;
    return x < 0 ? ` - ${t}` : ` + ${t}`;
};

export function CoordsPanel() {
    const doc = useApp((s) => s.doc);
    const computed = useApp((s) => s.computed);
    const st = getApp();
    const rows = doc.order.map((id) => ({ id, o: doc.objects[id], c: computed[id] })).filter((r) => r.o && r.c && r.o.visible);
    const points = rows.filter((r) => r.c.k === 'point');
    const planes = rows.filter((r) => r.c.k === 'plane');
    const lines = rows.filter((r) => r.c.k === 'line' && r.o.kind !== 'segment');
    const spheres = rows.filter((r) => r.c.k === 'sphere');
    const vectors = rows.filter((r) => r.c.k === 'vector');
    if (!rows.length) return <Empty icon="axis-3d" title="Chưa có đối tượng" text="Tọa độ, phương trình mặt phẳng, đường thẳng và mặt cầu sẽ hiện ở đây." />;
    return (
        <>
            <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>
                Hệ trục Oxyz: Oz hướng lên. {doc.settings.unitSymbol ? `Đơn vị: ${doc.settings.unitSymbol}.` : ''} Dạng chính xác được nhận dạng từ giá trị số (sai số &lt; 10⁻⁹).
            </p>
            {points.length > 0 && (
                <Section title={`Điểm (${points.length})`}>
                    <div className="coord-table">
                        {points.map(({ id, o, c }) =>
                            c.k === 'point' ? (
                                <button key={id} className="coord-line" onClick={() => st.select([id])}>
                                    <Tex>{`${nm(o.name)}\\left(${c.p.map(ex).join(';\\ ')}\\right)`}</Tex>
                                </button>
                            ) : null
                        )}
                    </div>
                </Section>
            )}
            {planes.length > 0 && (
                <Section title="Mặt phẳng">
                    {planes.map(({ id, o, c }) =>
                        c.k === 'plane' ? (
                            <button key={id} className="coord-line" onClick={() => st.select([id])}>
                                <Tex>{`${nm(o.name)}:\\ ${planeEquationLatex(c)}`}</Tex>
                            </button>
                        ) : null
                    )}
                </Section>
            )}
            {lines.length > 0 && (
                <Section title="Đường thẳng (tham số)">
                    {lines.map(({ id, o, c }) =>
                        c.k === 'line' ? (
                            <button key={id} className="coord-line" onClick={() => st.select([id])}>
                                <Tex>{`${nm(o.name)}:\\ \\begin{cases} x = ${ex(c.p[0])}${signed(c.d[0])}t \\\\ y = ${ex(c.p[1])}${signed(c.d[1])}t \\\\ z = ${ex(c.p[2])}${signed(c.d[2])}t \\end{cases}`}</Tex>
                            </button>
                        ) : null
                    )}
                </Section>
            )}
            {spheres.length > 0 && (
                <Section title="Mặt cầu">
                    {spheres.map(({ id, o, c }) =>
                        c.k === 'sphere' ? (
                            <button key={id} className="coord-line" onClick={() => st.select([id])}>
                                <Tex>{`${nm(o.name)}:\\ ${sq('x', c.c[0])} + ${sq('y', c.c[1])} + ${sq('z', c.c[2])} = ${ex(c.r * c.r)}`}</Tex>
                            </button>
                        ) : null
                    )}
                </Section>
            )}
            {vectors.length > 0 && (
                <Section title="Vectơ">
                    {vectors.map(({ id, o, c }) =>
                        c.k === 'vector' ? (
                            <button key={id} className="coord-line" onClick={() => st.select([id])}>
                                <Tex>{`\\vec{${nm(o.name)}} = \\left(${c.v.map(ex).join(';\\ ')}\\right),\\ |\\vec{${nm(o.name)}}| = ${ex(Math.hypot(...c.v))}`}</Tex>
                            </button>
                        ) : null
                    )}
                </Section>
            )}
        </>
    );
}
