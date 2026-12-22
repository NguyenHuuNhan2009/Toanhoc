// Bốn việc làm được với một hình, mỗi việc là một hình thật: bấm vào là mở đúng hình đó trong phòng dựng.

import { memo, useEffect, useRef, useState } from 'react';
import { openDoc } from '../../store/actions';
import { getApp } from '../../store/store';
import { Icon } from '../icons';
import { DEMOS, demoFigure, type Demo } from './figures';
import { hueStyle } from './Tiles';

const cache = new Map<string, string>();

const DemoCard = memo(function DemoCard({ d, dark }: { d: Demo; dark: boolean }) {
    const ref = useRef<HTMLButtonElement>(null);
    const key = `${d.key}:${dark}`;
    const [svg, setSvg] = useState(() => cache.get(key) ?? '');
    useEffect(() => {
        const hit = cache.get(key);
        setSvg(hit ?? '');
        if (hit || !ref.current) return;
        const io = new IntersectionObserver(
            (es) => {
                if (!es.some((e) => e.isIntersecting)) return;
                io.disconnect();
                const s = demoFigure(d, dark).frame(0).main;
                cache.set(key, s);
                setSvg(s);
            },
            { rootMargin: '300px 0px' }
        );
        io.observe(ref.current);
        return () => io.disconnect();
    }, [d, dark, key]);
    return (
        <button
            ref={ref}
            className="demo"
            style={hueStyle(d.hue)}
            onClick={() => {
                const { doc, select } = d.build();
                openDoc(doc, select ? [select] : []);
                getApp().setDisplay({ axes: !!d.axes });
                getApp().set({ rightTab: 'props' });
            }}
        >
            <span className="demo-text">
                <b>{d.title}</b>
                <span>{d.text}</span>
                <span className="go">
                    Mở thử <Icon name="arrow-right" size={14} />
                </span>
            </span>
            <span className="demo-figure" dangerouslySetInnerHTML={{ __html: svg }} />
        </button>
    );
});

export function Demos({ dark }: { dark: boolean }) {
    return (
        <section className="demos wrap">
            <h2>Có hình rồi, làm gì tiếp?</h2>
            <p>Mở hình lên là cắt, đo, trải phẳng được ngay. Xong thì trình chiếu từng bước trên lớp, tải thành video, gửi bằng liên kết hoặc mã QR, in lời giải ra PDF.</p>
            <div className="demo-grid">
                {DEMOS.map((d) => (
                    <DemoCard key={d.key} d={d} dark={dark} />
                ))}
            </div>
        </section>
    );
}
