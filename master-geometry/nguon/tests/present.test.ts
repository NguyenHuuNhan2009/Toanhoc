import { describe, expect, it } from 'vitest';
import { DocDraft, addTemplateSolid } from '../src/geometry-core/doc';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { emptyDoc } from '../src/geometry-core/types';
import { buildProblem } from '../src/natural-language/build';
import { parseProblem } from '../src/natural-language/parser';
import { applyFrame, partialPolyline, progressAt } from '../src/present/frame';
import { buildScript, timeline, visibleThrough } from '../src/present/script';
import { buildScene, DEFAULT_DISPLAY } from '../src/renderer-2d/scene';
import { DEFAULT_CAMERA, makeView } from '../src/renderer-2d/camera';
import { drawScene } from '../src/renderer-2d/draw';
import { fitToPoints, scenePointsForFit } from '../src/renderer-2d/fit';

const pyramid = () => {
    const { doc } = buildProblem(parseProblem('Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy, SA = a√2. Tính góc giữa SC và (ABCD) và khoảng cách từ A đến (SBD). Tính thể tích khối chóp.'));
    return { doc, computed: evaluateDoc(doc).computed };
};

describe('kịch bản trình chiếu', () => {
    it('hình chóp từ đề: đề bài → đáy → đỉnh → 3 câu → tổng kết', () => {
        const { doc, computed } = pyramid();
        const shots = buildScript(doc, computed);
        expect(shots.map((s) => s.kicker)).toEqual(['Đề bài', 'Bước 1', 'Bước 2', 'Câu 1', 'Câu 2', 'Câu 3', 'Tổng kết']);
        expect(shots[1].title).toBe('Dựng đáy ABCD');
        expect(shots[2].title).toBe('Dựng đỉnh S và các cạnh bên');
        // giả thiết SA ⟂ (ABCD) được tô sáng kèm ký hiệu góc vuông
        expect(shots[2].highlights.some((h) => h.type === 'right')).toBe(true);
        expect(shots[2].lines?.join(' ')).toContain('SA');
        expect(shots[3].title).toBe('Góc giữa đường thẳng SC và mặt phẳng (ABCD)');
        expect(shots[6].summary).toHaveLength(3);
        // mọi đối tượng nhìn thấy đều có mặt ở cảnh cuối
        const all = visibleThrough(shots, shots.length - 1, doc);
        for (const id of doc.order) if (doc.objects[id].visible) expect(all.has(id)).toBe(true);
        expect(timeline(shots).total).toBeGreaterThan(30);
    });

    it('khung hình: đầu cảnh đáy chưa có cạnh, cuối cảnh có đủ 4 cạnh đáy; mặt chỉ hiện ở cảnh 2', () => {
        const { doc, computed } = pyramid();
        const shots = buildScript(doc, computed);
        const vis = visibleThrough(shots, 1, doc);
        const scene = buildScene({ ...doc, order: doc.order.filter((id) => vis.has(id)) }, computed, DEFAULT_DISPLAY);
        const o = { accent: '#f80', markSize: 0.1 };
        const start = applyFrame(scene, progressAt(shots, 1, 0), shots[1].highlights, 0, o);
        expect(start.lines.filter((l) => l.role === 'edge' || l.role === 'line').length).toBe(0);
        expect(start.faces.length).toBe(0);
        const end = applyFrame(scene, progressAt(shots, 1, shots[1].dur), shots[1].highlights, shots[1].dur, o);
        const names = new Set(end.lines.map((l) => doc.objects[l.id]?.name).filter(Boolean));
        for (const n of ['AB', 'BC', 'CD', 'AD']) expect(names.has(n)).toBe(true);
        expect(names.has('SA')).toBe(false);
        expect(end.faces.filter((f) => f.role === 'solid').length).toBe(0);
        const vis2 = visibleThrough(shots, 2, doc);
        const scene2 = buildScene({ ...doc, order: doc.order.filter((id) => vis2.has(id)) }, computed, DEFAULT_DISPLAY);
        const end2 = applyFrame(scene2, progressAt(shots, 2, shots[2].dur), shots[2].highlights, shots[2].dur, o);
        expect(end2.faces.filter((f) => f.role === 'solid').length).toBe(5);
        // nét khuất chỉ xuất hiện khi khối đã hiện: cuối cảnh đáy không có nét đứt, cuối cảnh 2 có
        const cam = fitToPoints(DEFAULT_CAMERA, scenePointsForFit(scene2, false), 600, 400, 0.12);
        const view = makeView(cam, 600, 400);
        expect(end.occ).toHaveLength(0);
        expect(drawScene(end, view, { hidden: 'dash', fills: true, grid: false }).strokes.some((st) => st.hidden)).toBe(false);
        expect(drawScene(end2, view, { hidden: 'dash', fills: true, grid: false }).strokes.some((st) => st.hidden)).toBe(true);
    });

    it('lăng trụ / lập phương: đáy dưới rồi cạnh bên, mặt trên', () => {
        const dr = new DocDraft(emptyDoc('Lập phương'));
        addTemplateSolid(dr, 'cube', { a: 2 });
        const doc = dr.done();
        const computed = evaluateDoc(doc).computed;
        const shots = buildScript(doc, computed);
        expect(shots[1].title).toBe('Dựng đáy ABCD');
        expect(shots[2].title).toContain('cạnh còn lại');
        const drawn = shots[2].beats.filter((b) => b.kind === 'draw').map((b) => doc.objects[b.ids[0]].name);
        expect(drawn).toHaveLength(8);
        // cạnh bên (từ đáy lên) vẽ trước các cạnh mặt trên
        expect(drawn.slice(0, 4).every((n) => /'/.test(n) && /[ABCD]/.test(n.replace(/[A-D]'/g, '')))).toBe(true);
    });

    const script = (text: string) => {
        const { doc } = buildProblem(parseProblem(text));
        const computed = evaluateDoc(doc).computed;
        return { doc, computed, shots: buildScript(doc, computed) };
    };

    it('đề đúng/sai: mỗi mệnh đề một cảnh có kết luận, tổng kết liệt kê đủ', () => {
        const { shots } = script('Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA ⊥ (ABCD), SA = a√2. Xét tính đúng sai:\na) BC ⊥ (SAB).\nb) Góc giữa SC và (ABCD) bằng 60°.');
        const claims = shots.filter((s) => s.goal);
        expect(claims.map((s) => [s.kicker, s.goal!.word])).toEqual([
            ['Mệnh đề a', 'Đúng'],
            ['Mệnh đề b', 'Sai']
        ]);
        for (const s of claims) {
            expect(s.verdictAt).toBeGreaterThan(0);
            expect(s.verdictAt).toBeLessThan(s.dur);
        }
        const last = shots[shots.length - 1];
        expect(last.goals).toHaveLength(2);
        // mệnh đề đã có cảnh riêng thì không lặp lại thành câu hỏi
        expect(shots.filter((s) => s.kicker.startsWith('Câu'))).toHaveLength(0);
    });

    it('đề chứng minh: cảnh kết luận ghi rõ là kiểm tra trên hình', () => {
        const { shots } = script('Cho hình chóp S.ABC có đáy ABC là tam giác vuông tại B, SA vuông góc với đáy. Chứng minh BC ⊥ (SAB).');
        const s = shots.find((x) => x.goal)!;
        expect(s.goal!.claim).toBe(false);
        expect(s.goal!.word).toBe('Đúng trên hình');
    });

    it('đề thiếu số liệu: cảnh dựng đáy nói rõ hình vẽ minh họa với số nào', () => {
        const { shots } = script('Cho hình chóp S.ABC. Gọi M là trung điểm của SA. Tính tỉ số thể tích của khối chóp S.MBC và khối chóp S.ABC.');
        expect(shots.find((s) => s.title === 'Dựng đáy ABC')!.note).toMatch(/^Đề chưa cho đủ số liệu/);
        const full = script('Cho tứ diện đều ABCD cạnh a. Tính thể tích khối tứ diện.');
        expect(full.shots.every((s) => !s.note)).toBe(true);
    });

    it('cắt đường gấp khúc theo độ dài', () => {
        expect(partialPolyline([[0, 0, 0], [2, 0, 0]], 0.25)).toEqual([[0, 0, 0], [0.5, 0, 0]]);
        expect(partialPolyline([[0, 0, 0], [1, 0, 0], [1, 1, 0]], 0.75)).toEqual([[0, 0, 0], [1, 0, 0], [1, 0.5, 0]]);
    });
});
