// Mẫu nhận diện dùng chung cho bộ tách câu hỏi và bộ đọc đáp án.
import type { AnswerValue, QuestionOptions, QuestionType } from '../../shared/types.ts';

export const QUESTION_RE =
    /^(?:Câu|CÂU|Bài|BÀI|Question|QUESTION)\s*(\d{1,3})\s*(?:[([]\s*([\d.,]+)\s*(?:điểm|đ)\s*[)\]])?\s*[.:)\-–]?\s*(?:[([]\s*([\d.,]+)\s*(?:điểm|đ)\s*[)\]])?\s*(.*)$/u;

export const SECTION_RE = /^(?:PHẦN|Phần|PART|Part)\s+([IVX]{1,4}|\d{1,2})\b\s*[.:\-–]?\s*(.*)$/u;

export const SOLUTION_RE = /^(?:Lời\s+giải(?:\s+chi\s+tiết)?|Hướng\s+dẫn(?:\s+giải)?|Giải(?:\s+thích)?|Phân\s+tích)\s*[:.]?\s*(.*)$/iu;

export const INLINE_ANSWER_RE = /^(?:Đáp\s*án(?:\s+đúng)?|ĐA|Đáp\s*số|Kết\s+quả)\s*[:.]\s*(.+)$/iu;

/** "Chọn A", "Chọn đáp án B", "=> Chọn C", "Đáp án D" trong lời giải */
export const CHOOSE_RE = /(?:^|[\s.;,:>→⇒])(?:Chọn|chọn|CHỌN)\s*(?:đáp\s*án|phương\s*án|ĐÁP\s*ÁN)?\s*[:.]?\s*([A-D])\b(?![\p{L}])/u;
export const ANSWER_IS_RE = /(?:^|[\s.;,:])(?:Đáp\s*án|ĐÁP\s*ÁN)\s*(?:đúng\s*)?(?:là\s*)?[:.]?\s*([A-D])\b(?![\p{L}])/u;

export function romanToInt(s: string): number {
    if (/^\d+$/.test(s)) return Number(s);
    const v: Record<string, number> = { I: 1, V: 5, X: 10 };
    let n = 0;
    for (let i = 0; i < s.length; i++) {
        const a = v[s[i]] ?? 0;
        const b = v[s[i + 1]] ?? 0;
        n += a < b ? -a : a;
    }
    return n;
}

/** Nhận dạng tiêu đề phần đáp án / hướng dẫn giải ở cuối đề */
export function isAnswerHeading(text: string): boolean {
    const t = text.trim().replace(/^[*#\s]+|[*\s]+$/g, '');
    if (t.length > 90) return false;
    const m = t.match(/^(?:[IVX]+\s*[.\-–]\s*)?(?:(BẢNG|Bảng)\s+)?(ĐÁP\s*ÁN|Đáp\s*án|đáp\s*án|HƯỚNG\s+DẪN\s+(?:GIẢI|CHẤM)|LỜI\s+GIẢI\s+(?:CHI\s+TIẾT|THAM\s+KHẢO))(.*)$/u);
    if (!m) return false;
    const keyword = m[2];
    const rest = m[3] ?? '';
    if (/^\s*[:.]?\s*[A-D]\s*\.?\s*$/.test(rest)) return false; // "Đáp án C"
    if (/^\s*[:.]\s*\S/.test(rest) && !/^\s*[:.]\s*$/.test(rest)) {
        // "Đáp án: ..." có nội dung phía sau -> đáp án của một câu, không phải tiêu đề
        return false;
    }
    const upper = keyword === keyword.toUpperCase();
    if (/^HƯỚNG|^LỜI/.test(keyword)) return upper;
    if (upper) return true;
    return /^\s*(?:(?:và|&)\s+lời\s+giải.*|chi\s+tiết|tham\s+khảo|đề.*|mã\s+đề.*|[:.])?\s*$/iu.test(rest);
}

export interface SectionInfo {
    type: QuestionType | null;
    scorePer: number | null;
}

export function parseScore(s: string | undefined | null): number | null {
    if (!s) return null;
    const n = Number(s.replace(',', '.'));
    return Number.isFinite(n) && n > 0 && n <= 1000 ? n : null;
}

/** Suy ra dạng câu hỏi và điểm mỗi câu từ lời dẫn của một phần đề */
export function sectionInfo(text: string): SectionInfo {
    const t = text.toLowerCase();
    let type: QuestionType | null = null;
    if (/đúng\s*[-/]?\s*sai|đúng hoặc sai/.test(t)) type = 'true_false';
    else if (/trả\s+lời\s+ngắn|điền\s+(?:đáp\s+án|kết\s+quả|số)|tự\s+luận\s+ngắn/.test(t)) type = 'short_answer';
    else if (/ghép|nối\s+(?:mỗi|các|cột)|cột\s+a/.test(t)) type = 'matching';
    else if (/nhiều\s+phương\s+án|một\s+phương\s+án|bốn\s+phương\s+án|trắc\s+nghiệm\s+(?:khách\s+quan|lựa\s+chọn)|chọn\s+một\s+(?:phương\s+án|đáp\s+án)/.test(t))
        type = 'single_choice';
    const sm = t.match(/mỗi\s+câu(?:\s+hỏi)?(?:\s+(?:trả\s+lời\s+)?đúng)?(?:\s+(?:được|là))?\s*[:(]?\s*([\d.,]+)\s*điểm/);
    return { type, scorePer: sm ? parseScore(sm[1]) : null };
}

const TRUE_TOKENS = new Set(['đ', 'đúng', 'd', 't', 'true', 'đ.', 'dung', 'đung']);
const FALSE_TOKENS = new Set(['s', 'sai', 'f', 'false', 's.']);

function tfToken(s: string): boolean | null {
    const t = s.trim().toLowerCase().replace(/[.,;:]$/, '');
    if (TRUE_TOKENS.has(t)) return true;
    if (FALSE_TOKENS.has(t)) return false;
    return null;
}

/** Diễn giải chuỗi đáp án thô thành đáp án đúng cấu trúc theo dạng câu hỏi; trả lỗi nếu không chắc chắn */
export function interpretAnswer(
    type: QuestionType,
    options: QuestionOptions,
    rawInput: string
): { value: AnswerValue; accepted?: string[] } | { error: string } {
    const raw = rawInput
        .replace(/\*+/g, '')
        .replace(/^(?:Chọn|Đáp\s*án(?:\s+đúng)?|ĐA|Đáp\s*số|Kết\s+quả)\s*(?:là)?\s*[:.]?\s*/iu, '')
        .trim();
    if (!raw) return { error: 'Đáp án trống' };
    switch (type) {
        case 'single_choice': {
            const keys = options.kind === 'single_choice' ? options.choices.map((c) => c.key) : ['A', 'B', 'C', 'D'];
            const m = raw.match(/^[([]?\s*([A-Za-z])\s*[)\].]?$/);
            if (!m) return { error: `Không đọc được đáp án trắc nghiệm từ "${rawInput.trim()}"` };
            const k = m[1].toUpperCase();
            if (!keys.includes(k)) return { error: `Đáp án "${k}" không có trong các phương án` };
            return { value: { choice: k } };
        }
        case 'true_false': {
            const keys = options.kind === 'true_false' ? options.statements.map((s) => s.key) : [];
            if (!keys.length) return { error: 'Câu chưa có mệnh đề để gán đáp án Đúng/Sai' };
            const values: Record<string, boolean> = {};
            // dạng "a) Đ b) S ..." / "a-Đúng; b-Sai" / "a. Đ"
            const re = /([a-h])\s*[).:\-–]?\s*(Đúng|Sai|Đ|S|True|False|T|F)(?![\p{L}])/giu;
            let m: RegExpExecArray | null;
            let found = 0;
            while ((m = re.exec(raw))) {
                const v = tfToken(m[2]);
                if (v !== null && keys.includes(m[1].toLowerCase())) {
                    values[m[1].toLowerCase()] = v;
                    found++;
                }
            }
            if (!found) {
                // dạng gọn "ĐSĐS" / "Đ S Đ S" / "Đ-S-Đ-S" / "Đúng, Sai, ..."
                const tokens = raw.match(/Đúng|Sai|[ĐSTFđs]/giu) ?? [];
                const cleaned = raw.replace(/[\s,;\-–/|]+/g, '');
                const recon = tokens.join('');
                if (tokens.length === keys.length && recon.length === cleaned.length) {
                    tokens.forEach((tk, i) => {
                        const v = tfToken(tk);
                        if (v !== null) values[keys[i]] = v;
                    });
                }
            }
            if (Object.keys(values).length !== keys.length)
                return { error: `Đáp án Đúng/Sai "${rawInput.trim()}" không khớp đủ ${keys.length} mệnh đề` };
            return { value: { values } };
        }
        case 'matching': {
            const left = options.kind === 'matching' ? options.left.map((s) => s.key) : [];
            const right = options.kind === 'matching' ? options.right.map((s) => s.key) : [];
            const pairs: Record<string, string> = {};
            const re = /(\d{1,2})\s*[-–→>:.)]*\s*([a-h])(?![\p{L}])/giu;
            let m: RegExpExecArray | null;
            while ((m = re.exec(raw))) if (left.includes(m[1]) && right.includes(m[2].toLowerCase())) pairs[m[1]] = m[2].toLowerCase();
            if (!left.length || Object.keys(pairs).length !== left.length)
                return { error: `Đáp án ghép "${rawInput.trim()}" không khớp đủ ${left.length || '?'} ý` };
            return { value: { pairs } };
        }
        case 'short_answer': {
            const parts = raw
                .replace(/\.$/, '')
                .split(/\s*(?:;|\bhoặc\b|\|)\s*/iu)
                .map((s) => s.replace(/^\$|\$$/g, '').trim())
                .filter(Boolean);
            if (!parts.length) return { error: 'Đáp án trống' };
            if (parts[0].length > 60) return { error: `Đáp án trả lời ngắn quá dài: "${parts[0].slice(0, 40)}…"` };
            return { value: { text: parts[0] }, accepted: parts.slice(1) };
        }
    }
}

/** Chuỗi trông giống một đáp án (dùng để nhận ra bảng đáp án viết dạng "Câu 1: A" khi không có tiêu đề) */
export function looksLikeAnswerToken(s: string): boolean {
    const t = s.trim().replace(/\.$/, '');
    if (!t) return false;
    if (/^[A-D]$/.test(t)) return true;
    if (/^(?:[a-d]\s*[).:\-–]?\s*(?:Đúng|Sai|Đ|S)[\s,;]*){2,}$/iu.test(t)) return true;
    if (/^[ĐS](?:[\s,\-]*[ĐS]){1,5}$/u.test(t)) return true;
    if (/^-?\d+(?:[.,]\d+)?$/.test(t)) return true;
    return false;
}
