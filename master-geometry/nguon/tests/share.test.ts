import { describe, expect, it } from 'vitest';
import { addTemplateSolid, DocDraft, updateTemplate } from '../src/geometry-core/doc';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { emptyDoc, type GeoDoc } from '../src/geometry-core/types';
import { buildProblem } from '../src/natural-language/build';
import { parseProblem } from '../src/natural-language/parser';
import { baseHash, canon, rounded } from '../src/persistence/basediff';
import { parseDoc } from '../src/persistence/serialize';
import { decodeShare, encodeFull, encodeShare, shareTokenFromHash, shareUrl } from '../src/persistence/share';
import { BANK, buildBankDoc } from '../src/problems/bank';
import { listGoals } from '../src/relations/goals';
import { recordTry, revealQuestion } from '../src/problems/exercise';
import { CATALOG } from '../src/solids/catalog';

const PROBLEM = 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy, SA = a√2. Tính góc giữa SC và (ABCD) và khoảng cách từ A đến (SBD). Tính thể tích khối chóp.';

/** mở lại từ mã chia sẻ phải ra đúng dự án, y như mở từ liên kết đầy đủ (số thực giữ 12 chữ số có nghĩa) */
async function roundTrip(doc: GeoDoc) {
    const token = await encodeShare(doc);
    const back = await decodeShare(token);
    expect('error' in back).toBe(false);
    expect(canon(back)).toBe(canon(parseDoc(JSON.stringify(rounded(doc)))));
    const viaFull = await decodeShare(await encodeFull(doc));
    expect(canon(back)).toBe(canon(viaFull));
    return { token, back: back as GeoDoc };
}

function templateDoc(title: string, key: string, params: Record<string, number>) {
    const dr = new DocDraft(emptyDoc(title));
    const r = addTemplateSolid(dr, key, params);
    return { dr, ...r };
}

describe('chia sẻ bằng liên kết', () => {
    it('đề bài: liên kết ngắn dựa trên đề, mở lại đúng hình và đúng kết quả đo', async () => {
        const { doc } = buildProblem(parseProblem(PROBLEM));
        const { token, back } = await roundTrip(doc);
        expect(token[0]).toBe('b');
        expect(token).toMatch(/^b[A-Za-z0-9_-]+$/);
        const full = await encodeFull(doc);
        expect(full[0]).toBe('z');
        expect(token.length).toBeLessThan(full.length / 2);
        const url = shareUrl(token, 'https://example.org/app/');
        expect(shareTokenFromHash(url.slice(url.indexOf('#')))).toBe(token);
        const a = evaluateDoc(doc).computed,
            b = evaluateDoc(back).computed;
        for (const id of doc.order) {
            const x = a[id],
                y = b[id];
            if (x.k === 'measure' && y.k === 'measure') expect(y.result.value).toBeCloseTo(x.result.value, 9);
        }
    });

    it('hình mẫu đã sửa (đổi tham số, thêm trung điểm và phép đo, đổi màu, xoá một cạnh): liên kết ngắn, mở lại đúng', async () => {
        const first = templateDoc('Hình chóp', 'pyramid', { base: 5, a: 2, h: 3, foot: 1 });
        const { vertices } = first;
        const dr = new DocDraft(updateTemplate(first.dr.done(), first.solid, { h: 4.25 }).doc);
        const M = dr.add('point', { type: 'midpoint', a: vertices.S, b: vertices.C }, { name: 'M' });
        const pl = dr.add('plane', { type: 'plane3', a: vertices.S, b: vertices.B, c: vertices.D }, { name: '(SBD)', visible: false });
        dr.add('measure', { type: 'measure', what: 'distance', refs: [M, pl] }, { name: 'd(M, (SBD))' });
        dr.set(vertices.S, { style: { color: '#d9577a' } });
        const edge = dr.doc.order.find((id) => dr.doc.objects[id].kind === 'segment')!;
        delete dr.doc.objects[edge];
        dr.doc.order = dr.doc.order.filter((id) => id !== edge);
        dr.doc.settings.unitSymbol = 'a';
        const doc = dr.done();
        const { token } = await roundTrip(doc);
        expect(token[0]).toBe('b');
        expect(token.length).toBeLessThan(400);
        expect(token.length).toBeLessThan((await encodeFull(doc)).length / 3);
    });

    it('mọi hình trong thư viện mở lại đúng và liên kết rất ngắn', async () => {
        for (const e of CATALOG) {
            const { dr } = templateDoc(e.title, e.template, e.params);
            const { token } = await roundTrip(dr.done());
            expect(token[0], e.id).toBe('b');
            expect(token.length, e.id).toBeLessThan(80);
        }
    });

    it('bài VD–VDC kèm trạng thái Thử sức (đã giải, đã xem lời giải, số lần thử)', async () => {
        for (const item of BANK) {
            const doc = buildBankDoc(item);
            const ex = doc.exercise!;
            doc.exercise = revealQuestion(recordTry(recordTry(ex, ex.questions[0], false), ex.questions[0], true), [ex.questions[ex.questions.length - 1]]);
            const { token, back } = await roundTrip(doc);
            expect(token[0], item.id).toBe('b');
            expect(token.length, item.id).toBeLessThan(160);
            expect(back.exercise!.solved).toEqual([ex.questions[0]]);
        }
    });

    it('đề đúng/sai, đề chứng minh: người nhận thấy đủ mệnh đề và cùng kết luận', async () => {
        const { doc } = buildProblem(parseProblem('Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA ⊥ (ABCD), SA = a√2. Xét tính đúng sai:\na) BC ⊥ (SAB).\nb) Góc giữa SC và (ABCD) bằng 60°.'));
        const { token, back } = await roundTrip(doc);
        expect(token[0]).toBe('b');
        const words = (d: GeoDoc) => listGoals(d, evaluateDoc(d).computed).map((g) => `${g.label} ${g.word}`);
        expect(words(back)).toEqual(['a Đúng', 'b Sai']);
        expect(words(back)).toEqual(words(doc));
    });

    it('mã của hình gốc: bỏ qua sai số làm tròn và câu chữ, nhưng đổi khi hình đổi', () => {
        const build = () => buildProblem(parseProblem(PROBLEM)).doc;
        const base = baseHash(build());
        const near = build();
        const solid = near.order.map((id) => near.objects[id]).find((o) => o.def.type === 'template')!;
        const params = (solid.def as { params: Record<string, number> }).params;
        params.h *= 1 + 1e-13;
        near.facts = near.facts.map((f) => ({ ...f, text: `${f.text} ` }));
        expect(baseHash(near)).toBe(base);
        params.h *= 1.01;
        expect(baseHash(near)).not.toBe(base);
    });

    it('dự án không dựa trên hình gốc nào: dùng liên kết đầy đủ', async () => {
        const dr = new DocDraft(emptyDoc('Tự dựng'));
        const A = dr.add('point', { type: 'coords', x: 0, y: 0, z: 0 }, { name: 'A' });
        const B = dr.add('point', { type: 'coords', x: 1.2345678901234567, y: 2, z: 0 }, { name: 'B' });
        dr.segment(A, B);
        const { token } = await roundTrip(dr.done());
        expect(token[0]).toBe('z');
    });

    it('liên kết hỏng, hình gốc lạ hoặc tạo bằng phiên bản cũ: báo lỗi rõ ràng, không mở sai hình', async () => {
        expect(await decodeShare('zAAAA')).toHaveProperty('error');
        expect(await decodeShare('bAAAA')).toHaveProperty('error');
        expect(await decodeShare('qabc')).toHaveProperty('error');
        expect(shareTokenFromHash('#/studio')).toBeNull();
        const pack = async (o: unknown) => {
            const bytes = new Uint8Array(await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
            return 'b' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        };
        const old = (await decodeShare(await pack({ b: ['t', 'cube', { a: 4 }], h: 'khongdung' }))) as { error: string };
        expect(old.error).toMatch(/phiên bản cũ/);
        const unknown = (await decodeShare(await pack({ b: ['b', 'khong-co-bai-nay'], h: 'x' }))) as { error: string };
        expect(unknown.error).toMatch(/không có trong phiên bản/);
    });
});
