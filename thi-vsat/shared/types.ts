// Kiểu dữ liệu dùng chung giữa máy chủ và giao diện.
// Lưu ý: KHÔNG có kiểu nào ở đây chứa đáp án chuẩn ngoài các kiểu dành cho quản trị (Admin*)
// và kiểu xem lại bài sau khi nộp (Review*). Đáp án chỉ do máy chủ gửi khi đã được phép.

export type Role = 'admin' | 'candidate';

export interface User {
    id: string;
    username: string;
    displayName: string;
    role: Role;
}

export type QuestionType = 'single_choice' | 'true_false' | 'matching' | 'short_answer';

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
    single_choice: 'Trắc nghiệm một đáp án',
    true_false: 'Đúng/Sai',
    matching: 'Ghép hợp',
    short_answer: 'Trả lời ngắn'
};

export interface ChoiceItem {
    key: string;
    content: string;
}

export interface SingleChoiceOptions {
    kind: 'single_choice';
    choices: ChoiceItem[];
}
export interface TrueFalseOptions {
    kind: 'true_false';
    statements: ChoiceItem[];
}
export interface MatchingOptions {
    kind: 'matching';
    leftTitle: string;
    rightTitle: string;
    left: ChoiceItem[];
    right: ChoiceItem[];
}
export interface ShortAnswerOptions {
    kind: 'short_answer';
    /** Hướng dẫn định dạng hiển thị dưới ô nhập, ví dụ "Làm tròn đến hàng phần mười" */
    inputHint: string;
    maxLength: number;
}
export type QuestionOptions = SingleChoiceOptions | TrueFalseOptions | MatchingOptions | ShortAnswerOptions;

// ---- Câu trả lời của thí sinh (cùng cấu trúc với đáp án chuẩn) ----
export interface SingleChoiceAnswer {
    choice: string;
}
export interface TrueFalseAnswer {
    values: Record<string, boolean>;
}
export interface MatchingAnswer {
    pairs: Record<string, string>;
}
export interface ShortAnswerAnswer {
    text: string;
}
export type AnswerValue = SingleChoiceAnswer | TrueFalseAnswer | MatchingAnswer | ShortAnswerAnswer;

// ---- Quy tắc chấm (chỉ quản trị và máy chủ thấy) ----
export interface ShortAnswerRule {
    caseSensitive: boolean;
    ignoreSpaces: boolean;
    /** Coi dấu phẩy và dấu chấm thập phân là như nhau (2,5 = 2.5) */
    decimalCommaEquivalent: boolean;
    /** So sánh theo giá trị số (chấp nhận 0,50 = 0.5 = 1/2) */
    numeric: boolean;
    /** Sai số tuyệt đối cho phép khi so sánh số (0 = phải bằng đúng) */
    tolerance: number;
}
export interface GradingRule {
    shortAnswer?: ShortAnswerRule;
}
/** Điểm từng phần cho Đúng/Sai và Ghép hợp.
 *  none: đúng hết mới có điểm; proportional: điểm × số ý đúng / tổng số ý;
 *  tiers: tiers[k] = số điểm khi đúng k ý (do đề quy định, ví dụ 0; 0,1; 0,25; 0,5; 1). */
export type PartialCreditRule = { mode: 'none' } | { mode: 'proportional' } | { mode: 'tiers'; tiers: number[] };

export const DEFAULT_SHORT_RULE: ShortAnswerRule = {
    caseSensitive: false,
    ignoreSpaces: true,
    decimalCommaEquivalent: true,
    numeric: true,
    tolerance: 0
};

// ---- Đề thi ----
export type ExamStatus = 'draft' | 'published' | 'hidden' | 'archived';
export const EXAM_STATUS_LABEL: Record<ExamStatus, string> = {
    draft: 'Bản nháp',
    published: 'Đã xuất bản',
    hidden: 'Đang ẩn',
    archived: 'Lưu trữ'
};

export interface RoundingRule {
    decimals: number;
    mode: 'half_up' | 'floor' | 'ceil' | 'none';
}

export interface ExamSettings {
    instructions: string;
    allowReviewAnswers: boolean;
    allowViewCorrect: boolean;
    allowViewExplanation: boolean;
    allowRetake: boolean;
    /** 0 = không giới hạn (chỉ có nghĩa khi allowRetake) */
    maxAttempts: number;
    rounding: RoundingRule;
}

export const DEFAULT_EXAM_SETTINGS: ExamSettings = {
    instructions: '',
    allowReviewAnswers: true,
    allowViewCorrect: true,
    allowViewExplanation: true,
    allowRetake: true,
    maxAttempts: 0,
    rounding: { decimals: 2, mode: 'half_up' }
};

export interface ExamMeta {
    id: string;
    title: string;
    subject: string;
    examCode: string;
    description: string;
    durationSeconds: number;
    totalQuestions: number;
    totalScore: number;
}

/** Câu hỏi gửi cho thí sinh: không có đáp án, không có lời giải */
export interface PublicQuestion {
    id: string;
    number: number;
    label: string;
    section: string;
    type: QuestionType;
    content: string;
    options: QuestionOptions;
    score: number;
}

export interface PublicExamInfo extends ExamMeta {
    settings: Pick<ExamSettings, 'instructions' | 'allowReviewAnswers' | 'allowViewCorrect' | 'allowViewExplanation' | 'allowRetake' | 'maxAttempts'>;
    publishedAt: number | null;
    versionNo: number;
    sections: { title: string; count: number; type: QuestionType | 'mixed' }[];
}

export interface ExamListItem extends ExamMeta {
    publishedAt: number | null;
    createdAt: number;
}

// ---- Lượt thi ----
export type AttemptStatus = 'in_progress' | 'submitted';

export interface AttemptAnswerState {
    answer: AnswerValue | null;
    flagged: boolean;
    seq: number;
}

export interface AttemptState {
    id: string;
    status: AttemptStatus;
    exam: ExamMeta & { versionNo: number };
    questions: PublicQuestion[];
    answers: Record<string, AttemptAnswerState>;
    currentIndex: number;
    startedAt: number;
    deadlineAt: number;
    submittedAt: number | null;
    serverNow: number;
}

export interface AnswerChange {
    questionId: string;
    /** undefined = không đổi câu trả lời; null = xoá câu trả lời */
    answer?: AnswerValue | null;
    flagged?: boolean;
    seq: number;
}

export interface SaveResponse {
    accepted: { questionId: string; seq: number }[];
    serverNow: number;
    deadlineAt: number;
}

export type QuestionOutcome = 'correct' | 'incorrect' | 'partial' | 'blank';

export interface QuestionResult {
    questionId: string;
    number: number;
    label: string;
    section: string;
    type: QuestionType;
    outcome: QuestionOutcome;
    earned: number;
    max: number;
}

export interface AttemptResult {
    attemptId: string;
    exam: ExamMeta & { versionNo: number };
    totalScore: number;
    maxScore: number;
    correctCount: number;
    incorrectCount: number;
    partialCount: number;
    blankCount: number;
    answeredCount: number;
    totalQuestions: number;
    startedAt: number;
    submittedAt: number;
    durationUsedSeconds: number;
    submitReason: 'manual' | 'timeout';
    questions: QuestionResult[];
    policy: { allowReviewAnswers: boolean; allowViewCorrect: boolean; allowViewExplanation: boolean; canRetake: boolean };
}

export interface ReviewQuestion extends PublicQuestion {
    yourAnswer: AnswerValue | null;
    correctAnswer: AnswerValue | null;
    acceptedAnswers: string[];
    explanation: string | null;
    outcome: QuestionOutcome;
    earned: number;
}

export interface AttemptReview {
    attemptId: string;
    exam: ExamMeta & { versionNo: number };
    questions: ReviewQuestion[];
    policy: AttemptResult['policy'];
}

export interface MyAttemptItem {
    id: string;
    examId: string;
    examTitle: string;
    examCode: string;
    status: AttemptStatus;
    startedAt: number;
    submittedAt: number | null;
    deadlineAt: number;
    score: number | null;
    maxScore: number | null;
}

// ---- Quản trị ----
/** Dấu đánh tại chỗ công thức/ảnh không hiển thị được (WMF/EMF) — phải sửa trước khi xuất bản */
export const UNSUPPORTED_MARK = '⟦cần nhập lại⟧';

export type IssueCode =
    | 'missing_answer'
    | 'answer_invalid'
    | 'answer_conflict'
    | 'answer_from_solution'
    | 'missing_options'
    | 'missing_content'
    | 'missing_score'
    | 'type_guess'
    | 'ocr_uncertain'
    | 'math_check'
    | 'unsupported_media'
    | 'number_issue';

export interface Issue {
    code: IssueCode;
    message: string;
    /** error: chặn xuất bản; warning: cần quản trị viên kiểm tra rồi xác nhận câu */
    severity: 'error' | 'warning';
}

export interface AdminAnswerKey {
    correctAnswer: AnswerValue | null;
    acceptedAnswers: string[];
    gradingRule: GradingRule;
    partialCreditRule: PartialCreditRule;
    source: 'parsed' | 'solution' | 'manual' | 'json' | null;
    verifiedBy: string | null;
    verifiedByName: string | null;
    verifiedAt: number | null;
}

export interface AdminQuestion {
    id: string;
    examId: string;
    number: number;
    label: string;
    section: string;
    type: QuestionType;
    content: string;
    options: QuestionOptions;
    score: number | null;
    topic: string;
    explanation: string;
    displayOrder: number;
    parseNotes: Issue[];
    answerKey: AdminAnswerKey;
    /** Vấn đề hiện tại, tính lại mỗi lần đọc */
    issues: Issue[];
    updatedAt: number;
}

export interface ExamVersionInfo {
    id: string;
    versionNo: number;
    createdAt: number;
    createdByName: string | null;
    questionCount: number;
    totalScore: number;
    attemptCount: number;
}

export interface AdminExamListItem {
    id: string;
    title: string;
    subject: string;
    examCode: string;
    durationSeconds: number;
    totalQuestions: number;
    totalScore: number;
    status: ExamStatus;
    createdAt: number;
    updatedAt: number;
    publishedAt: number | null;
    currentVersionNo: number | null;
    hasUnpublishedChanges: boolean;
    attemptCount: number;
}

export interface SourcePage {
    mediaId: string;
    uploadName: string;
    page: number;
    width: number;
    height: number;
}

export interface AdminExam extends AdminExamListItem {
    description: string;
    settings: ExamSettings;
    questions: AdminQuestion[];
    versions: ExamVersionInfo[];
    sourcePages: SourcePage[];
    publishCheck: { ok: boolean; problems: string[] };
}

export interface ImportJobView {
    id: string;
    status: 'queued' | 'processing' | 'done' | 'failed';
    progress: number;
    step: string;
    log: { at: number; level: 'info' | 'warn' | 'error'; message: string }[];
    examId: string | null;
    files: { id: string; kind: 'exam' | 'answer' | 'solution'; name: string; size: number; mime: string }[];
    summary: {
        questionCount: number;
        answeredCount: number;
        warningCount: number;
        errorCount: number;
        ocrPages: number;
    } | null;
    createdAt: number;
    finishedAt: number | null;
    error: string | null;
}
