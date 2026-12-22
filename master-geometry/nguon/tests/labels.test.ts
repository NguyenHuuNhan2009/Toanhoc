import { describe, expect, it } from 'vitest';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { buildProblem } from '../src/natural-language/build';
import { parseProblem } from '../src/natural-language/parser';
import { DEFAULT_CAMERA, makeView } from '../src/renderer-2d/camera';
import { drawScene, segHitsBox } from '../src/renderer-2d/draw';
import { fitToPoints, scenePointsForFit } from '../src/renderer-2d/fit';
import { buildScene, DEFAULT_DISPLAY } from '../src/renderer-2d/scene';
import { labelRuns, labelWidth, mixHex } from '../src/renderer-2d/svg';

type Box = [number, number, number, number];
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

describe('đặt nhãn', () => {
    it('đoạn thẳng cắt / không cắt hộp', () => {
        const b: Box = [0, 0, 10, 10];
        expect(segHitsBox([-5, 5, 15, 5], b)).toBe(true);
        expect(segHitsBox([2, 2, 3, 3], b)).toBe(true);
        expect(segHitsBox([-5, -5, -1, 20], b)).toBe(false);
        expect(segHitsBox([11, -5, 20, 5], b)).toBe(false);
        expect(segHitsBox([-5, 20, 20, -5], b)).toBe(true);
    });

    it('chữ trên hình viết như trong sách: chữ cái nghiêng, số thẳng, số mũ và dấu phẩy trên nâng lên', () => {
        const parts = (text: string, role = 'measure') => labelRuns({ text, role, italic: true }).map((r) => `${r.italic ? '/' : ''}${r.s}${r.dy < 0 ? '^' : r.dy > 0 ? '_' : ''}`);
        expect(parts('V = a³√2/3')).toEqual(['/V', ' = ', '/a', '3^', '√2/3']);
        expect(parts('a√10/5')).toEqual(['/a', '√10/5']);
        expect(parts('2,5 cm')).toEqual(['2,5 ', 'cm']);
        expect(parts("A'", 'point')).toEqual(['/A', '′^']);
        expect(parts('M1', 'point')).toEqual(['/M', '1_']);
        // có chữ tiếng Việt thì giữ phông chữ thường
        expect(parts('không xác định')).toHaveLength(1);
        expect(labelWidth({ text: 'V = a³√2/3', role: 'measure' })).toBeGreaterThan(labelWidth({ text: '45°', role: 'measure' }));
    });

    it('pha màu nhãn khuất về phía nền', () => {
        expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
        expect(mixHex('#6c5ce0', '#fff', 0)).toBe('#6c5ce0');
        expect(mixHex('rgb(0,0,0)', '#fff', 0.5)).toBeNull();
    });

    it('nhãn số đo của hình chóp không đè lên nhau, lên tên điểm hay chấm điểm (nhiều góc nhìn, khung nhỏ)', () => {
        const { doc } = buildProblem(parseProblem('Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy, SA = a√2. Tính góc giữa SC và (ABCD) và khoảng cách từ A đến (SBD). Tính thể tích khối chóp.'));
        const { computed } = evaluateDoc(doc);
        const scene = buildScene(doc, computed, DEFAULT_DISPLAY);
        for (const [w, h] of [[360, 300], [520, 420]]) {
            for (const yaw of [-60, -35, -10, 20, 45, 130]) {
                const cam = fitToPoints({ ...DEFAULT_CAMERA, yaw }, scenePointsForFit(scene, false), w, h, 0.12);
                const list = drawScene(scene, makeView(cam, w, h), { hidden: 'dash', fills: true, grid: false, labelSize: 16 });
                const meas = list.labels.filter((l) => l.role === 'measure');
                expect(meas.length).toBe(3);
                const box = (l: (typeof meas)[number]): Box => {
                    const hw = (labelWidth(l) * l.size) / 2 + 3,
                        hh = l.size * 0.62;
                    return [l.at[0] - hw, l.at[1] - hh, l.at[0] + hw, l.at[1] + hh];
                };
                const names = list.labels.filter((l) => l.role === 'point').map((l): Box => [l.at[0] - l.size * 0.45, l.at[1] - l.size * 0.6, l.at[0] + l.size * 0.45, l.at[1] + l.size * 0.6]);
                const dots = list.dots.filter((d) => d.show).map((d): Box => [d.at[0] - d.r, d.at[1] - d.r, d.at[0] + d.r, d.at[1] + d.r]);
                for (let i = 0; i < meas.length; i++) {
                    const b = box(meas[i]);
                    for (let j = i + 1; j < meas.length; j++) expect(overlap(b, box(meas[j])), `${w}×${h} yaw ${yaw}: ${meas[i].text} / ${meas[j].text}`).toBe(0);
                    for (const n of names) expect(overlap(b, n), `${w}×${h} yaw ${yaw}: ${meas[i].text} đè tên điểm`).toBe(0);
                    for (const d of dots) expect(overlap(b, d), `${w}×${h} yaw ${yaw}: ${meas[i].text} đè chấm điểm`).toBe(0);
                }
            }
        }
    });
});
