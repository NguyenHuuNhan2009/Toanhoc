import { describe, expect, it } from 'vitest';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import type { GeoDoc } from '../src/geometry-core/types';
import { buildProblem } from '../src/natural-language/build';
import { parseProblem } from '../src/natural-language/parser';
import { decodeShare, encodeShare, shareTokenFromHash, shareUrl } from '../src/persistence/share';

describe('chia sẻ bằng liên kết', () => {
    it('nén rồi mở lại đúng hình, đúng kết quả đo', async () => {
        const { doc } = buildProblem(parseProblem('Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy, SA = a√2. Tính góc giữa SC và (ABCD) và khoảng cách từ A đến (SBD). Tính thể tích khối chóp.'));
        const token = await encodeShare(doc);
        expect(token[0]).toBe('z');
        expect(token).toMatch(/^z[A-Za-z0-9_-]+$/);
        const url = shareUrl(token, 'https://example.org/app/');
        expect(url.length).toBeLessThan(2400);
        expect(shareTokenFromHash(url.slice(url.indexOf('#')))).toBe(token);
        const back = (await decodeShare(token)) as GeoDoc;
        expect('error' in back).toBe(false);
        expect(back.name).toBe(doc.name);
        expect(back.problem).toBe(doc.problem);
        expect(back.order).toEqual(doc.order);
        const a = evaluateDoc(doc).computed,
            b = evaluateDoc(back).computed;
        for (const id of doc.order) {
            const x = a[id],
                y = b[id];
            if (x.k === 'measure' && y.k === 'measure') expect(y.result.value).toBeCloseTo(x.result.value, 9);
        }
    });
    it('liên kết hỏng báo lỗi rõ ràng, không làm hỏng ứng dụng', async () => {
        expect(await decodeShare('zAAAA')).toHaveProperty('error');
        expect(await decodeShare('qabc')).toHaveProperty('error');
        expect(shareTokenFromHash('#/studio')).toBeNull();
    });
});
