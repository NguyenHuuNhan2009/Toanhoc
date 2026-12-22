// Các hình dựng sẵn ở trang đầu: hình lớn cạnh ô nhập đề và bốn ví dụ "Mở thử trong phòng dựng".
// Mọi hình là tài liệu thật của lõi hình học, bấm vào là mở đúng hình đó.

import { evaluateDoc } from '../../geometry-core/evaluate';
import type { GeoDoc, Id } from '../../geometry-core/types';
import { Kit } from '../../problems/kit';
import { DEFAULT_CAMERA } from '../../renderer-2d/camera';
import { figureCamera, figureScene, LiveScene, type FigureOpts } from '../../renderer-2d/thumb';
import { BASE } from '../../solids/bases';
import { CATEGORY_HUE } from '../../solids/catalog';

/** đề của hình lớn ở trang đầu (mở trong phòng dựng thì có sẵn đề và hai phép đo) */
const HERO_STATEMENT = 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA vuông góc với mặt phẳng (ABCD), SA = a√2. Tính góc giữa SC và mặt phẳng (ABCD).';

export function heroDoc(): GeoDoc {
    const k = new Kit('Hình chóp S.ABCD', HERO_STATEMENT);
    k.template('pyramid', { base: BASE.SQUARE, a: 1, foot: 1, h: Math.SQRT2 });
    k.line('AC', { dashed: true });
    k.ask('angle', [k.line('SC'), k.plane('base')], 'Góc giữa SC và (ABCD)');
    k.ask('length', [k.line('SA')], 'Độ dài SA');
    return k.done();
}

/** màu kính của từng mặt: hai mặt chồng lên nhau khi nhìn từ trước cùng tông để màu không bị xỉn */
const HERO_FACES: Record<string, string> = { ABCD: '#b4d6f7', ABS: '#a99af0', BCS: '#a99af0', CDS: '#7cb8ea', ADS: '#7fd6b8' };

export function heroFigure(w: number, h: number, dark: boolean): LiveScene {
    const doc = heroDoc();
    const small = w < 460;
    const o: FigureOpts = { w, h, dark, grid: true, glass: true, shadow: 'faces', tint: CATEGORY_HUE.pyramid, uid: 'hero', labelSize: small ? 17 : 22, strokeScale: small ? 1.05 : 1.3, pad: small ? 0.13 : 0.15, cam: { yaw: 64, pitch: 17 } };
    const scene = figureScene(doc, evaluateDoc(doc).computed, o);
    const names = new Map(scene.points.filter((p) => !p.aux && p.name).map((p) => [p.p.join(), p.name]));
    for (const f of scene.faces) {
        const key = f.pts.map((p) => names.get(p.join()) ?? '').sort().join('');
        if (f.role === 'solid') f.color = HERO_FACES[key] ?? f.color;
    }
    // trên hình lớn chỉ ghi giá trị đúng, bỏ phần xấp xỉ
    for (const t of scene.texts) if (t.role === 'measure') t.text = t.text.replace(/ ≈.*$/, '');
    scene.grid = { half: 3, step: 0.5 };
    return new LiveScene(scene, figureCamera(scene, o), o);
}

export interface Demo {
    key: string;
    title: string;
    text: string;
    hue: string;
    axes?: boolean;
    cam?: { yaw: number; pitch: number };
    build: () => { doc: GeoDoc; select?: Id };
}

export const DEMOS: Demo[] = [
    {
        key: 'section',
        title: 'Thiết diện qua ba điểm',
        text: 'Chọn ba điểm: mặt cắt hiện ra, có tên hình và diện tích.',
        hue: CATEGORY_HUE.box,
        build: () => {
            const k = new Kit('Thiết diện của hình lập phương', '', '');
            k.template('cube', { a: 4 });
            k.midpoint('M', 'AB');
            k.midpoint('N', 'BC');
            k.midpoint('P', "CC'");
            const s = k.section(k.plane('MNP'));
            return { doc: k.done(), select: s };
        }
    },
    {
        key: 'sphere',
        title: 'Mặt cầu ngoại tiếp',
        text: 'Tâm, bán kính của mặt cầu đi qua mọi đỉnh, kèm lời giải.',
        hue: CATEGORY_HUE.pyramid,
        build: () => {
            const k = new Kit('Mặt cầu ngoại tiếp hình chóp', '', '');
            k.template('pyramid', { base: BASE.SQUARE, a: 4, foot: 0, h: 4.4 });
            const s = k.dr.add('sphere', { type: 'circumsphere', pts: ['S', 'A', 'B', 'C'].map((n) => k.P(n)) }, { name: 'Mặt cầu ngoại tiếp', style: { color: '#c9a35c', opacity: 0.16 } });
            return { doc: k.done(), select: s };
        }
    },
    {
        key: 'net',
        title: 'Khai triển từng mặt',
        text: 'Trải khối chóp, lăng trụ, hộp ra mặt phẳng rồi gấp lại.',
        hue: CATEGORY_HUE.prism,
        cam: { yaw: 34, pitch: 34 },
        build: () => {
            const k = new Kit('Khai triển hình lập phương', '', '');
            const s = k.template('cube', { a: 4 });
            k.dr.set(s, { style: { ...k.dr.doc.objects[s].style, unfold: 0.62 } });
            return { doc: k.done(), select: s };
        }
    },
    {
        key: 'oxyz',
        title: 'Hệ trục Oxyz',
        text: 'Nhập toạ độ, kéo điểm chạy trên trục, đọc phương trình.',
        hue: CATEGORY_HUE.tetra,
        axes: true,
        build: () => {
            const k = new Kit('Mặt phẳng theo đoạn chắn', '', '');
            const s = k.template('tetra-trirect', { a: 3, b: 4, c: 3, lbl: 0 });
            return { doc: k.done(), select: s };
        }
    }
];

export function demoFigure(d: Demo, dark: boolean): LiveScene {
    const { doc } = d.build();
    const o: FigureOpts = { w: 320, h: 230, dark, glass: true, axes: d.axes, grid: d.axes, tint: d.hue, uid: `d-${d.key}`, labelSize: 17, strokeScale: 1.05, thumb: true, maxLabels: 14, pad: 0.12, cam: d.cam ?? { yaw: DEFAULT_CAMERA.yaw, pitch: DEFAULT_CAMERA.pitch } };
    const scene = figureScene(doc, evaluateDoc(doc).computed, o);
    return new LiveScene(scene, figureCamera(scene, o), o);
}
