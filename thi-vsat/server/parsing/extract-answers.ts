// AnswerKeyExtractionService: đọc đáp án từ phần đáp án cuối đề, bảng đáp án, file đáp án riêng
// hoặc file lời giải; ghép đáp án với đúng số câu (theo phần đề nếu có) và đánh dấu chỗ có thể ghép nhầm.
import type { SourceLine } from './types.ts';
import { ANSWER_IS_RE, CHOOSE_RE, QUESTION_RE, romanToInt, SECTION_RE, SOLUTION_RE } from './patterns.ts';

export interface AnswerEntry {
    /** thứ tự phần đề trong file đáp án (0, 1, 2...) hoặc null nếu file đáp án không chia phần */
    sectionIdx: number | null;
    number: number;
    raw: string;
    origin: 'key' | 'solution';
}

export interface ExplanationEntry {
    sectionIdx: number | null;
    number: number;
    text: string;
}

export interface AnswerParse {
    entries: AnswerEntry[];
    explanations: ExplanationEntry[];
    hasSections: boolean;
    duplicates: string[];
}

function cells(line: string): string[] {
    let s = line.trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|')) s = s.slice(0, -1);
    return s.split('|').map((c) => c.trim());
}

const isInt = (s: string) => /^\d{1,3}$/.test(s.trim());
const COMPACT_MC = /(?:^|[\s,;|])(?:Câu\s*)?(\d{1,3})\s*[.\-:)–]?\s*([A-D])(?=$|[\s,;|.])/gu;
const SECTION_PREFIX_RE = /^(?:PHẦN|Phần|PART|Part)\s+[IVX\d]+\s*[.:\-–]?\s*/u;
const ANSWER_START_RE = /^(?:Câu\s*)?\d{1,3}\s*[.\-:)–]/iu;
const COMPACT_TF = /(?:^|[\s,;|])(?:Câu\s*)?(\d{1,3})\s*[.\-:)–]\s*([ĐS](?:\s*[ĐS]){1,5})(?=$|[\s,;|.])/gu;

export function parseAnswerLines(lines: SourceLine[], origin: 'key' | 'solution' = 'key'): AnswerParse {
    const entries: AnswerEntry[] = [];
    const explanations: ExplanationEntry[] = [];
    const duplicates: string[] = [];
    let sectionIdx: number | null = null;
    let hasSections = false;
    const seen = new Map<string, string>();

    const add = (number: number, raw: string, from: 'key' | 'solution' = origin) => {
        const r = raw.trim();
        if (!r || !Number.isInteger(number)) return;
        const k = `${sectionIdx ?? '-'}:${number}`;
        const prev = seen.get(k);
        if (prev !== undefined) {
            if (prev.replace(/\s/g, '') !== r.replace(/\s/g, '')) duplicates.push(`Câu ${number}: "${prev}" và "${r}"`);
            return;
        }
        seen.set(k, r);
        entries.push({ sectionIdx, number, raw: r, origin: from });
    };

    // khối "Câu N ..." trong phần lời giải
    let block: { number: number; first: string; lines: string[] } | null = null;
    const closeBlock = () => {
        if (!block) return;
        const b = block;
        block = null;
        const firstAnswer = b.first.trim();
        // "Câu 1: A" / "Câu 2. ĐSĐS" / "Câu 3: 2,5"
        if (firstAnswer && firstAnswer.length <= 60 && !b.lines.length) {
            add(b.number, firstAnswer);
            return;
        }
        const all = [b.first, ...b.lines].filter((x) => x.trim());
        let solStart = all.findIndex((l) => SOLUTION_RE.test(l.trim()));
        const explanation = (solStart >= 0 ? [all[solStart].replace(SOLUTION_RE, '$1'), ...all.slice(solStart + 1)] : all).join('\n').trim();
        if (explanation) explanations.push({ sectionIdx, number: b.number, text: explanation });
        // đáp án trong lời giải: "Chọn A" / "Đáp án: B" / "Đáp án: a) Đ b) S ..." / "Đáp số: 2,5"
        let ans: string | null = null;
        for (const l of all) {
            const cm = l.match(CHOOSE_RE) ?? l.match(ANSWER_IS_RE);
            if (cm) ans = cm[1];
            const da = l.match(/^(?:Đáp\s*án|ĐA|Đáp\s*số|Kết\s+quả)\s*[:.]\s*(.+)$/iu);
            if (da) ans = da[1].trim();
        }
        if (!ans && firstAnswer && firstAnswer.length <= 40 && /^[A-D]\.?$|^[ĐS]{2,6}$|^-?\d+([.,]\d+)?$/u.test(firstAnswer)) ans = firstAnswer;
        if (ans) add(b.number, ans, solStart >= 0 || origin === 'solution' ? 'solution' : origin);
        solStart = -1;
    };

    let pendingNumbers: number[] | null = null;
    let tfNumber: number | null = null;
    let tfBuf: string[] = [];
    const flushTf = () => {
        if (tfNumber !== null && tfBuf.length) add(tfNumber, tfBuf.join(' '));
        tfNumber = null;
        tfBuf = [];
    };

    const handle = (text: string, afterSectionHeading = false): void => {
        const sm = text.match(SECTION_RE);
        if (sm && text.length < 300) {
            closeBlock();
            flushTf();
            pendingNumbers = null;
            hasSections = true;
            sectionIdx = sectionIdx === null ? 0 : sectionIdx + 1;
            // phần đánh số La Mã: dùng đúng số (PHẦN II -> thứ tự 1)
            const n = romanToInt(sm[1]);
            if (n >= 1 && n <= 20) sectionIdx = n - 1;
            // đáp án viết ngay sau tiêu đề phần: "PHẦN I: 1.A 2.B" / "PHẦN II: Câu 1: a) Đ b) S ..."
            const rest = text.replace(SECTION_PREFIX_RE, '').trim();
            if (rest && rest !== text && ANSWER_START_RE.test(rest)) handle(rest, true);
            return;
        }

        if (text.startsWith('|')) {
            closeBlock();
            const cs = cells(text);
            const label = cs[0] ?? '';
            // hàng số câu: "| Câu | 1 | 2 | 3 |" hoặc "| 1 | 2 | 3 |"
            const nums = (/^(câu|stt|số\s*câu)$/iu.test(label) ? cs.slice(1) : cs).filter((c) => c !== '');
            if (nums.length >= 2 && nums.every(isInt)) {
                flushTf();
                pendingNumbers = nums.map(Number);
                return;
            }
            if (pendingNumbers) {
                const vals = /^(đáp\s*án|đa|chọn|kết\s*quả)$/iu.test(label) ? cs.slice(1) : cs;
                const v = vals.filter((_, i) => i < pendingNumbers!.length);
                pendingNumbers.forEach((n, i) => v[i] !== undefined && add(n, v[i]));
                pendingNumbers = null;
                return;
            }
            // hàng Đúng/Sai: "| 1 | a) | Đ |" hoặc "| | b) | S |"
            const tfIdx = cs.findIndex((c) => /^[a-h]\s*\)?$/.test(c));
            if (tfIdx >= 0 && cs.slice(tfIdx + 1).some((c) => /^(Đúng|Sai|Đ|S)$/iu.test(c))) {
                const numCell = cs.slice(0, tfIdx).find((c) => isInt(c.replace(/^Câu\s*/iu, '')));
                if (numCell) {
                    flushTf();
                    tfNumber = Number(numCell.replace(/^Câu\s*/iu, ''));
                }
                const v = cs.slice(tfIdx + 1).find((c) => /^(Đúng|Sai|Đ|S)$/iu.test(c));
                if (tfNumber !== null && v) tfBuf.push(`${cs[tfIdx].replace(')', '')}) ${v}`);
                return;
            }
            flushTf();
            // hàng 2 cột "| 1 | A |" / "| Câu 1 | 2,5 |"
            const first = (cs[0] ?? '').replace(/^Câu\s*/iu, '');
            if (cs.length >= 2 && isInt(first) && cs[1]) {
                add(Number(first), cs.slice(1).filter(Boolean).join(' '));
                return;
            }
            // ô dạng "1.A" "2-B"
            let any = false;
            for (const c of cs) {
                const m = c.match(/^(?:Câu\s*)?(\d{1,3})\s*[.\-:)–]\s*(.+)$/iu);
                if (m) {
                    add(Number(m[1]), m[2]);
                    any = true;
                }
            }
            if (any) return;
            return;
        }
        flushTf();

        // hàng số câu dạng văn bản: "1 2 3 4 5" (hoặc "Câu 1 2 3") rồi "A B C D A" (hoặc "Đáp án A B C")
        const toks = text
            .replace(/^(?:Câu|STT|Số\s+câu)\s+(?=\d)/iu, '')
            .replace(/^(?:Đáp\s*án|ĐA|Chọn)\s*[:.]?\s+(?=\S)/iu, '')
            .split(/\s+/);
        if (toks.length >= 2 && toks.every(isInt)) {
            closeBlock();
            pendingNumbers = toks.map(Number);
            return;
        }
        if (pendingNumbers && toks.length === pendingNumbers.length) {
            pendingNumbers.forEach((n, i) => add(n, toks[i]));
            pendingNumbers = null;
            return;
        }
        pendingNumbers = null;

        // dạng gọn nhiều câu trên một dòng: "1.A 2.B 3-C" / "1. ĐSĐS 2. SSĐĐ"
        const mcs = [...text.matchAll(COMPACT_MC)];
        const tfs = [...text.matchAll(COMPACT_TF)];
        const qm = text.match(QUESTION_RE);
        if (!qm && (mcs.length >= (afterSectionHeading ? 1 : 2) || tfs.length >= 1)) {
            closeBlock();
            for (const m of mcs) add(Number(m[1]), m[2]);
            for (const m of tfs) add(Number(m[1]), m[2]);
            return;
        }
        if (qm) {
            // nhiều "Câu N" trên cùng một dòng: "Câu 1: A  Câu 2: B"
            const multi = [...text.matchAll(/Câu\s*(\d{1,3})\s*[.:)\-–]\s*(.*?)(?=\s*Câu\s*\d{1,3}\s*[.:)\-–]|$)/giu)];
            if (multi.length >= 2 && multi.every((m) => m[2].trim().length <= 30)) {
                closeBlock();
                for (const m of multi) add(Number(m[1]), m[2]);
                return;
            }
            closeBlock();
            block = { number: Number(qm[1]), first: (qm[4] ?? '').trim(), lines: [] };
            return;
        }
        if (block) (block as { lines: string[] }).lines.push(text);
    };

    for (const line of lines) {
        const text = line.text.trim();
        if (text) handle(text);
    }
    closeBlock();
    flushTf();
    return { entries, explanations, hasSections, duplicates };
}

export interface MatchTarget {
    sectionIndex: number;
    number: number;
}

/**
 * Ghép các mục (đáp án / lời giải) với câu hỏi. Trả về chỉ số câu hỏi cho từng mục (hoặc -1) và
 * cờ "có thể ghép nhầm" khi phải ghép theo thứ tự.
 */
export function matchEntries<T extends { sectionIdx: number | null; number: number }>(
    entries: T[],
    questions: MatchTarget[],
    examSectionCount: number
): { index: number[]; ambiguous: boolean; mode: string } {
    const uniqueNumbers = new Set(questions.map((q) => q.number)).size === questions.length;
    const keyHasSections = entries.some((e) => e.sectionIdx !== null);
    const index = entries.map(() => -1);
    if (keyHasSections && examSectionCount > 0) {
        // phần đề của câu hỏi tính theo thứ tự xuất hiện (0,1,2...); phần trong đáp án theo số La Mã
        entries.forEach((e, i) => {
            index[i] = questions.findIndex((q) => q.sectionIndex === e.sectionIdx && q.number === e.number);
        });
        if (index.some((x) => x >= 0)) return { index, ambiguous: false, mode: 'section+number' };
    }
    if (uniqueNumbers) {
        entries.forEach((e, i) => {
            index[i] = questions.findIndex((q) => q.number === e.number);
        });
        return { index, ambiguous: false, mode: 'number' };
    }
    // số câu bị lặp giữa các phần nhưng đáp án không chia phần: ghép theo thứ tự xuất hiện
    if (entries.length === questions.length) {
        entries.forEach((_, i) => (index[i] = i));
        return { index, ambiguous: true, mode: 'order' };
    }
    const used = new Set<number>();
    entries.forEach((e, i) => {
        const j = questions.findIndex((q, qi) => !used.has(qi) && q.number === e.number);
        if (j >= 0) {
            used.add(j);
            index[i] = j;
        }
    });
    return { index, ambiguous: true, mode: 'number-first-free' };
}
