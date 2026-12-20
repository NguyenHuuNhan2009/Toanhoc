// QuestionExtractionService: tách văn bản đã trích xuất thành các câu hỏi (số câu, nội dung, phương án,
// mệnh đề Đúng/Sai, cặp ghép, ô trả lời ngắn), nhận phần đề, điểm, đáp án ghi kèm và lời giải.
// Không tự suy đoán đáp án: chỉ đọc những gì có trong tài liệu, mọi chỗ không chắc đều gắn cờ.
import type { ChoiceItem, Issue, QuestionOptions, QuestionType } from '../../shared/types.ts';
import type { SourceLine } from './types.ts';
import {
    ANSWER_IS_RE,
    CHOOSE_RE,
    INLINE_ANSWER_RE,
    isAnswerHeading,
    looksLikeAnswerToken,
    parseScore,
    QUESTION_RE,
    romanToInt,
    SECTION_RE,
    sectionInfo,
    SOLUTION_RE
} from './patterns.ts';

export interface DraftQuestion {
    number: number;
    label: string;
    section: string;
    sectionIndex: number;
    sectionType: QuestionType | null;
    type: QuestionType;
    stem: string[];
    choices: ChoiceItem[];
    lettered: ChoiceItem[];
    numbered: ChoiceItem[];
    matchingTitles: [string, string] | null;
    inlineAnswer: string | null;
    solution: string[];
    solutionAnswer: string | null;
    score: number | null;
    notes: Issue[];
    ocr: boolean;
    ocrLow: { text: string; confidence: number }[];
    mathRisk: boolean;
}

export interface ExtractedSection {
    index: number;
    title: string;
    type: QuestionType | null;
    scorePer: number | null;
}

export interface QuestionExtraction {
    meta: { title?: string; subject?: string; examCode?: string; durationSeconds?: number };
    sections: ExtractedSection[];
    questions: DraftQuestion[];
    answerLines: SourceLine[];
    warnings: string[];
}

/** Tách các mục có ký hiệu (A. B. C. hoặc a) b) c)) nằm cùng một dòng. expected = ký hiệu phải bắt đầu. */
function splitMarked(line: string, expected: string, re: RegExp, sameDelimiter = false): ChoiceItem[] | null {
    const marks: { key: string; start: number; end: number }[] = [];
    let delimiter = '';
    let m: RegExpExecArray | null;
    let next = expected.charCodeAt(0);
    re.lastIndex = 0;
    while ((m = re.exec(line))) {
        const key = m[1];
        const start = m.index + (m[0].startsWith(' ') || m[0].startsWith('\t') ? 1 : 0);
        if (marks.length === 0 && start !== 0) return null; // ký hiệu đầu tiên phải đứng đầu dòng
        if (key.charCodeAt(0) !== next) {
            if (marks.length === 0) return null;
            continue; // ký hiệu khác thứ tự: coi là nội dung
        }
        // không tách bên trong công thức $...$
        const before = line.slice(0, start);
        if ((before.match(/(?<!\\)\$/g) || []).length % 2 === 1) continue;
        // mệnh đề a) b) c): các ký hiệu sau phải cùng kiểu với ký hiệu đầu (tránh tách nhầm "… số b. …")
        if (sameDelimiter && marks.length && m[2] !== delimiter) continue;
        if (!marks.length) delimiter = m[2] ?? '';
        marks.push({ key, start, end: m.index + m[0].length });
        next++;
    }
    if (!marks.length) return null;
    return marks.map((mk, i) => ({ key: mk.key, content: line.slice(mk.end, i + 1 < marks.length ? marks[i + 1].start : undefined).trim() }));
}

/** Tách các phương án A. B. C. D. nằm cùng một dòng (hoặc nhiều dòng). expected = ký hiệu phải bắt đầu. */
export function splitChoices(line: string, expected: string): ChoiceItem[] | null {
    return splitMarked(line, expected, /(?:^|\s)([A-H])\s*([.)])(?=\s|\S)/g);
}

/** Tách các mệnh đề a) b) c) d) (Đúng/Sai) hoặc mục cột B (ghép hợp), có thể nằm cùng một dòng. */
export function splitLettered(line: string, expected: string): ChoiceItem[] | null {
    return splitMarked(line, expected, /(?:^|\s)([a-h])\s*([.)])(?=\s|\S)/g, true);
}

const NUMBERED_RE = /^(\d{1,2})\s*[).]\s+(.*)$/;
const MATCH_CUE_RE = /\bghép\b|\bnối\b|cột\s*(?:A|1|trái)|cột\s*(?:B|2|phải)/iu;

function tableCells(line: string): string[] {
    let s = line.trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|')) s = s.slice(0, -1);
    return s.split('|').map((c) => c.trim());
}

function newQuestion(number: number, label: string, section: ExtractedSection | null, sectionIndex: number): DraftQuestion {
    return {
        number,
        label,
        section: section?.title ?? '',
        sectionIndex,
        sectionType: section?.type ?? null,
        type: 'single_choice',
        stem: [],
        choices: [],
        lettered: [],
        numbered: [],
        matchingTitles: null,
        inlineAnswer: null,
        solution: [],
        solutionAnswer: null,
        score: section?.scorePer ?? null,
        notes: [],
        ocr: false,
        ocrLow: [],
        mathRisk: false
    };
}

function extractMeta(lines: string[]): QuestionExtraction['meta'] {
    const meta: QuestionExtraction['meta'] = {};
    const all = lines.join('\n');
    const d = all.match(/Thời\s+gian(?:\s+làm\s+bài)?\s*[:：]?\s*(\d{1,3})\s*phút/iu);
    if (d) meta.durationSeconds = Number(d[1]) * 60;
    const code = all.match(/Mã\s+đề(?:\s+thi)?\s*[:：]?\s*([A-Za-z0-9-]{1,12})/iu);
    if (code) meta.examCode = code[1];
    const subj = all.match(/(?:^|\n|\s)Môn(?:\s+thi)?\s*[:：]\s*([^\n,;(|]{2,40})/iu) ?? all.match(/MÔN\s+(TOÁN(?:\s+HỌC)?)/u);
    if (subj) {
        const s = subj[1].trim().replace(/\s+/g, ' ');
        meta.subject = s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s;
    }
    const titleLine = lines.find((l) => /ĐỀ|KỲ THI|KÌ THI|THI THỬ|V-?SAT|ĐÁNH GIÁ/u.test(l) && l.length <= 160 && !/^\|/.test(l));
    if (titleLine) meta.title = titleLine.replace(/\s+/g, ' ').trim();
    else if (lines[0] && lines[0].length <= 160) meta.title = lines[0].trim();
    return meta;
}

export function extractQuestions(lines: SourceLine[]): QuestionExtraction {
    const questions: DraftQuestion[] = [];
    const sections: ExtractedSection[] = [];
    const header: string[] = [];
    const warnings: string[] = [];
    let answerStart = -1;
    let answerHasHeading = true;
    let section: ExtractedSection | null = null;
    let sectionIndex = -1;
    let q: DraftQuestion | null = null;
    let mode: 'stem' | 'choices' | 'lettered' | 'numbered' | 'solution' = 'stem';
    let pendingSectionLines = 0;

    const close = () => {
        if (q) questions.push(q);
        q = null;
        mode = 'stem';
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const text = line.text.trim();
        if (!text) continue;

        // phần đáp án / hướng dẫn giải cuối tài liệu
        if (questions.length + (q ? 1 : 0) > 0 && isAnswerHeading(text)) {
            answerStart = i;
            break;
        }

        const sm = text.match(SECTION_RE);
        if (sm && text.length < 400) {
            close();
            sectionIndex++;
            const idx = romanToInt(sm[1]);
            // lời dẫn có thể kéo sang 1–2 dòng sau
            const info = sectionInfo([text, lines[i + 1]?.text ?? '', lines[i + 2]?.text ?? ''].filter((t) => !QUESTION_RE.test(t.trim())).join(' '));
            // tiêu đề: "PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn." (bỏ phần hướng dẫn phía sau)
            const flat = text.replace(/\s+/g, ' ');
            const hm = flat.match(/^((?:PHẦN|Phần|PART|Part)\s+[IVX\d]+\s*[.:\-–]?)\s*(.*)$/u);
            const short = hm ? `${hm[1]} ${(hm[2].split(/(?<=[.])\s/)[0] ?? '').trim()}`.trim() : flat;
            section = { index: idx, title: short.length > 120 ? short.slice(0, 117) + '…' : short, type: info.type, scorePer: info.scorePer };
            sections.push(section);
            pendingSectionLines = 2;
            continue;
        }

        const qm = text.match(QUESTION_RE);
        if (qm) {
            const number = Number(qm[1]);
            const rest = (qm[4] ?? '').trim();
            const curSec = Math.max(sectionIndex, 0);
            const dup = questions.some((x) => x.sectionIndex === curSec && x.number === number) || (q !== null && (q as DraftQuestion).number === number);
            // bảng đáp án dạng "Câu 1: A" ở cuối tài liệu mà không có tiêu đề
            if (dup && looksLikeAnswerToken(rest)) {
                answerStart = i;
                answerHasHeading = false; // chính dòng này đã là đáp án
                break;
            }
            close();
            if (dup) {
                sectionIndex++; // đánh số lại từ đầu mà không có tiêu đề phần
                warnings.push(`Câu ${number} xuất hiện lại: coi như bắt đầu một phần mới.`);
            }
            q = newQuestion(number, `Câu ${number}`, section, Math.max(sectionIndex, 0));
            const sc = parseScore(qm[2] ?? qm[3]);
            if (sc !== null) q.score = sc;
            pendingSectionLines = 0;
            if (line.origin === 'ocr') q.ocr = true;
            if (line.uncertain) q.ocrLow.push({ text, confidence: line.confidence ?? 0 });
            if (line.mathRisk) q.mathRisk = true;
            if (rest) processLine(rest, line);
            continue;
        }

        if (!q) {
            // lời dẫn phần (đã dùng để suy dạng) và phần đầu đề
            if (pendingSectionLines > 0 && section) {
                pendingSectionLines--;
                continue;
            }
            header.push(text);
            continue;
        }
        processLine(text, line);
    }
    close();

    function processLine(text: string, line: SourceLine) {
        const cur = q as DraftQuestion;
        if (line.origin === 'ocr') cur.ocr = true;
        if (line.uncertain) cur.ocrLow.push({ text, confidence: line.confidence ?? 0 });
        if (line.mathRisk) cur.mathRisk = true;

        const sol = text.match(SOLUTION_RE);
        if (sol && mode !== 'solution' && text.length < 2000) {
            mode = 'solution';
            if (sol[1].trim()) cur.solution.push(sol[1].trim());
            const cm = sol[1].match(CHOOSE_RE);
            if (cm) cur.solutionAnswer = cm[1];
            return;
        }
        if (mode === 'solution') {
            cur.solution.push(text);
            const cm = text.match(CHOOSE_RE) ?? text.match(ANSWER_IS_RE);
            if (cm) cur.solutionAnswer = cm[1];
            const ia = text.match(INLINE_ANSWER_RE);
            if (ia && cur.solutionAnswer === null && cur.choices.length === 0) cur.solutionAnswer = ia[1].trim();
            return;
        }
        const ia = text.match(INLINE_ANSWER_RE);
        if (ia) {
            cur.inlineAnswer = ia[1].trim();
            return;
        }

        // dòng bảng
        if (line.table || text.startsWith('|')) {
            const cells = tableCells(text).filter((c) => c);
            const expected = cur.choices.length ? String.fromCharCode(cur.choices[cur.choices.length - 1].key.charCodeAt(0) + 1) : 'A';
            const asChoices = cells.length >= 1 ? splitChoices(cells.join('  '), expected) : null;
            if (asChoices && asChoices.length === cells.length && cells.every((c) => /^[A-H]\s*[.)]/.test(c))) {
                cur.choices.push(...asChoices);
                mode = 'choices';
                return;
            }
            const matchCue = cur.sectionType === 'matching' || MATCH_CUE_RE.test(cur.stem.join(' '));
            if (matchCue && cells.length === 2) {
                const [a, b] = cells;
                if (/^cột|^col/i.test(a) && /^cột|^col/i.test(b)) {
                    cur.matchingTitles = [a, b];
                    return;
                }
                const am = a.match(/^(\d{1,2})\s*[.)]?\s*(.*)$/);
                const bm = b.match(/^([a-h])\s*[.)]?\s*(.*)$/);
                if (am && am[2]) cur.numbered.push({ key: am[1], content: am[2] });
                if (bm && bm[2]) cur.lettered.push({ key: bm[1], content: bm[2] });
                if (am || bm) return;
            }
            cur.stem.push(text);
            return;
        }

        const expected = cur.choices.length ? String.fromCharCode(cur.choices[cur.choices.length - 1].key.charCodeAt(0) + 1) : 'A';
        const ch = splitChoices(text, expected);
        if (ch) {
            cur.choices.push(...ch);
            mode = 'choices';
            return;
        }
        const lettered = splitLettered(text, String.fromCharCode(97 + cur.lettered.length));
        if (lettered) {
            cur.lettered.push(...lettered);
            mode = 'lettered';
            return;
        }
        const matchCue = cur.sectionType === 'matching' || MATCH_CUE_RE.test(cur.stem.join(' '));
        const nm = text.match(NUMBERED_RE);
        if (nm && matchCue && Number(nm[1]) === cur.numbered.length + 1) {
            cur.numbered.push({ key: nm[1], content: nm[2].trim() });
            mode = 'numbered';
            return;
        }
        // dòng tiếp nối
        if (mode === 'choices' && cur.choices.length) {
            const last = cur.choices[cur.choices.length - 1];
            last.content = last.content ? `${last.content}\n${text}` : text;
        } else if (mode === 'lettered' && cur.lettered.length) {
            const last = cur.lettered[cur.lettered.length - 1];
            last.content = last.content ? `${last.content}\n${text}` : text;
        } else if (mode === 'numbered' && cur.numbered.length) {
            const last = cur.numbered[cur.numbered.length - 1];
            last.content = `${last.content}\n${text}`;
        } else cur.stem.push(text);
    }

    for (const dq of questions) finalizeType(dq);
    numberChecks(questions, warnings);

    return {
        meta: extractMeta(header),
        sections,
        questions,
        answerLines: answerStart >= 0 ? lines.slice(answerHasHeading ? answerStart + 1 : answerStart) : [],
        warnings
    };
}

function finalizeType(q: DraftQuestion) {
    const matchCue = q.sectionType === 'matching' || MATCH_CUE_RE.test(q.stem.join(' '));
    let type: QuestionType;
    if (q.sectionType) type = q.sectionType;
    else if (matchCue && q.numbered.length >= 2 && q.lettered.length >= 2) type = 'matching';
    else if (q.choices.length >= 2) type = 'single_choice';
    else if (q.lettered.length >= 2) type = 'true_false';
    else type = 'short_answer';
    q.type = type;

    if (!q.sectionType)
        q.notes.push({ code: 'type_guess', severity: 'warning', message: `Dạng câu "${typeLabel(type)}" được suy đoán từ bố cục (đề không ghi rõ phần): kiểm tra lại.` });

    // nếu dạng theo phần đề không khớp bố cục, giữ dạng của phần đề nhưng ghi chú
    if (type === 'single_choice' && q.choices.length < 2 && q.lettered.length >= 2) {
        q.notes.push({ code: 'type_guess', severity: 'warning', message: 'Phần đề là trắc nghiệm nhưng câu này có các ý a), b)...: kiểm tra lại dạng câu.' });
    }
    if (type === 'true_false' && q.lettered.length < 2 && q.choices.length >= 2) {
        // một số đề dùng A. B. C. D. cho mệnh đề Đúng/Sai
        q.lettered = q.choices.map((c) => ({ key: c.key.toLowerCase(), content: c.content }));
        q.choices = [];
    }
    if (q.ocr) {
        q.notes.push({
            code: 'ocr_uncertain',
            severity: 'warning',
            message: q.ocrLow.length
                ? `Nội dung đọc bằng OCR, có ${q.ocrLow.length} dòng độ tin cậy thấp (thấp nhất ${Math.min(...q.ocrLow.map((x) => x.confidence))}%): đối chiếu với bản gốc.`
                : 'Nội dung đọc bằng OCR: đối chiếu với bản gốc, đặc biệt là số và công thức.'
        });
    }
    if (q.mathRisk)
        q.notes.push({ code: 'math_check', severity: 'warning', message: 'Công thức có thể bị mất định dạng khi trích xuất (phân số, căn, mũ...): kiểm tra và sửa bằng LaTeX.' });
}

function typeLabel(t: QuestionType) {
    return { single_choice: 'Trắc nghiệm một đáp án', true_false: 'Đúng/Sai', matching: 'Ghép hợp', short_answer: 'Trả lời ngắn' }[t];
}

function numberChecks(questions: DraftQuestion[], warnings: string[]) {
    const bySection = new Map<number, DraftQuestion[]>();
    for (const q of questions) bySection.set(q.sectionIndex, [...(bySection.get(q.sectionIndex) ?? []), q]);
    for (const list of bySection.values()) {
        for (let i = 1; i < list.length; i++) {
            if (list[i].number !== list[i - 1].number + 1) {
                const msg = `Số câu không liên tục: sau Câu ${list[i - 1].number} là Câu ${list[i].number}.`;
                list[i].notes.push({ code: 'number_issue', severity: 'warning', message: msg + ' Có thể thiếu câu hoặc nhận nhầm.' });
                warnings.push(msg);
            }
        }
    }
}

/** Nội dung câu hỏi: phần dẫn + các ý không dùng làm phương án (để không làm mất chữ nào của đề) */
export function draftToContent(q: DraftQuestion): string {
    const parts = [...q.stem];
    const fmt = (items: ChoiceItem[], sep: string) => items.map((c) => `${c.key}${sep} ${c.content}`.trim());
    if (q.type !== 'single_choice' && q.choices.length) parts.push(...fmt(q.choices, '.'));
    if (q.type !== 'true_false' && q.type !== 'matching' && q.lettered.length) parts.push(...fmt(q.lettered, ')'));
    if (q.type !== 'matching' && q.numbered.length) parts.push(...fmt(q.numbered, '.'));
    // gộp dòng: dòng bảng giữ nguyên, dòng thường nối bằng xuống dòng
    return parts.join('\n').trim();
}

/** Chuyển câu nháp thành nội dung + phương án theo cấu trúc lưu trữ */
export function draftToOptions(q: DraftQuestion): QuestionOptions {
    switch (q.type) {
        case 'single_choice':
            return { kind: 'single_choice', choices: q.choices.length ? q.choices : [] };
        case 'true_false':
            return { kind: 'true_false', statements: q.lettered.map((s) => ({ key: s.key, content: s.content })) };
        case 'matching':
            return {
                kind: 'matching',
                leftTitle: q.matchingTitles?.[0] ?? 'Cột A',
                rightTitle: q.matchingTitles?.[1] ?? 'Cột B',
                left: q.numbered,
                right: q.lettered
            };
        case 'short_answer':
            return { kind: 'short_answer', inputHint: '', maxLength: 20 };
    }
}
