// Lược đồ cơ sở dữ liệu. Viết theo cú pháp chạy được trên cả SQLite và PostgreSQL;
// riêng kiểu dữ liệu nhị phân dùng ký hiệu {BLOB} để thay theo từng hệ.
//
// Tách biệt:
//   questions        — nội dung câu hỏi (bản đang soạn)
//   answer_keys      — ĐÁP ÁN CHUẨN, bảng riêng, chỉ máy chủ & quản trị đọc
//   exam_versions    — ảnh chụp đề tại thời điểm xuất bản (không có đáp án)
//   exam_version_keys— ảnh chụp đáp án + lời giải của từng phiên bản (chỉ dùng để chấm / xem lại khi được phép)
//   attempts, attempt_answers, attempt_results, attempt_events — lượt thi, bài làm, kết quả, nhật ký
import type { Db } from './index.ts';

const MIGRATIONS: { version: number; sql: string }[] = [
    {
        version: 1,
        sql: `
CREATE TABLE users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin','candidate')),
    disabled INTEGER NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL,
    last_login_at BIGINT
);

CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at BIGINT NOT NULL,
    expires_at BIGINT NOT NULL,
    ip TEXT,
    user_agent TEXT
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE exams (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '',
    exam_code TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    duration_seconds INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('draft','published','hidden','archived')),
    settings_json TEXT NOT NULL,
    current_version_id TEXT,
    has_unpublished_changes INTEGER NOT NULL DEFAULT 1,
    source_import_id TEXT,
    created_by TEXT REFERENCES users(id),
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    published_at BIGINT
);
CREATE INDEX idx_exams_status ON exams(status);

CREATE TABLE questions (
    id TEXT PRIMARY KEY,
    exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    question_number INTEGER NOT NULL,
    label TEXT NOT NULL,
    section TEXT NOT NULL DEFAULT '',
    question_type TEXT NOT NULL CHECK (question_type IN ('single_choice','true_false','matching','short_answer')),
    content TEXT NOT NULL,
    options_json TEXT NOT NULL,
    score DOUBLE PRECISION,
    topic TEXT NOT NULL DEFAULT '',
    explanation TEXT NOT NULL DEFAULT '',
    display_order INTEGER NOT NULL,
    parse_notes_json TEXT NOT NULL DEFAULT '[]',
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
);
CREATE INDEX idx_questions_exam ON questions(exam_id, display_order);

CREATE TABLE answer_keys (
    id TEXT PRIMARY KEY,
    question_id TEXT NOT NULL UNIQUE REFERENCES questions(id) ON DELETE CASCADE,
    correct_answer_json TEXT,
    grading_rule_json TEXT NOT NULL,
    accepted_answers_json TEXT NOT NULL DEFAULT '[]',
    partial_credit_rule_json TEXT NOT NULL,
    source TEXT,
    verified_by TEXT REFERENCES users(id),
    verified_at BIGINT,
    updated_at BIGINT NOT NULL
);

CREATE TABLE exam_versions (
    id TEXT PRIMARY KEY,
    exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    version_no INTEGER NOT NULL,
    meta_json TEXT NOT NULL,
    questions_json TEXT NOT NULL,
    created_by TEXT REFERENCES users(id),
    created_at BIGINT NOT NULL,
    UNIQUE (exam_id, version_no)
);

CREATE TABLE exam_version_keys (
    version_id TEXT PRIMARY KEY REFERENCES exam_versions(id) ON DELETE CASCADE,
    keys_json TEXT NOT NULL
);

CREATE TABLE version_media (
    version_id TEXT NOT NULL REFERENCES exam_versions(id) ON DELETE CASCADE,
    media_id TEXT NOT NULL,
    scope TEXT NOT NULL CHECK (scope IN ('public','explanation')),
    PRIMARY KEY (version_id, media_id, scope)
);
CREATE INDEX idx_version_media_media ON version_media(media_id);

CREATE TABLE media (
    id TEXT PRIMARY KEY,
    exam_id TEXT,
    kind TEXT NOT NULL CHECK (kind IN ('image','source_page')),
    mime TEXT NOT NULL,
    data {BLOB} NOT NULL,
    size INTEGER NOT NULL,
    width INTEGER,
    height INTEGER,
    sha256 TEXT NOT NULL,
    upload_id TEXT,
    page INTEGER,
    created_by TEXT,
    created_at BIGINT NOT NULL
);
CREATE INDEX idx_media_exam ON media(exam_id, kind);

CREATE TABLE import_jobs (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL CHECK (status IN ('queued','processing','done','failed')),
    progress INTEGER NOT NULL DEFAULT 0,
    step TEXT NOT NULL DEFAULT '',
    log_json TEXT NOT NULL DEFAULT '[]',
    exam_id TEXT,
    summary_json TEXT,
    error TEXT,
    options_json TEXT NOT NULL DEFAULT '{}',
    created_by TEXT REFERENCES users(id),
    created_at BIGINT NOT NULL,
    started_at BIGINT,
    finished_at BIGINT
);

CREATE TABLE uploads (
    id TEXT PRIMARY KEY,
    import_job_id TEXT REFERENCES import_jobs(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('exam','answer','solution')),
    original_name TEXT NOT NULL,
    stored_path TEXT NOT NULL,
    mime TEXT NOT NULL,
    ext TEXT NOT NULL,
    size INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    uploaded_by TEXT REFERENCES users(id),
    created_at BIGINT NOT NULL
);

CREATE TABLE attempts (
    id TEXT PRIMARY KEY,
    exam_id TEXT NOT NULL REFERENCES exams(id),
    exam_version_id TEXT NOT NULL REFERENCES exam_versions(id),
    candidate_id TEXT NOT NULL REFERENCES users(id),
    status TEXT NOT NULL CHECK (status IN ('in_progress','submitted')),
    started_at BIGINT NOT NULL,
    deadline_at BIGINT NOT NULL,
    submitted_at BIGINT,
    submit_reason TEXT,
    current_index INTEGER NOT NULL DEFAULT 0,
    score DOUBLE PRECISION,
    max_score DOUBLE PRECISION,
    grading_status TEXT NOT NULL DEFAULT 'pending' CHECK (grading_status IN ('pending','graded')),
    focus_lost_count INTEGER NOT NULL DEFAULT 0,
    submit_key TEXT
);
CREATE UNIQUE INDEX idx_attempts_one_active ON attempts(exam_id, candidate_id) WHERE status = 'in_progress';
CREATE INDEX idx_attempts_deadline ON attempts(status, deadline_at);
CREATE INDEX idx_attempts_candidate ON attempts(candidate_id, started_at);
CREATE INDEX idx_attempts_exam ON attempts(exam_id, started_at);

CREATE TABLE attempt_answers (
    attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
    question_id TEXT NOT NULL,
    answer_json TEXT,
    flagged INTEGER NOT NULL DEFAULT 0,
    seq INTEGER NOT NULL DEFAULT 0,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (attempt_id, question_id)
);

CREATE TABLE attempt_results (
    attempt_id TEXT PRIMARY KEY REFERENCES attempts(id) ON DELETE CASCADE,
    total_score DOUBLE PRECISION NOT NULL,
    max_score DOUBLE PRECISION NOT NULL,
    correct_count INTEGER NOT NULL,
    incorrect_count INTEGER NOT NULL,
    partial_count INTEGER NOT NULL,
    blank_count INTEGER NOT NULL,
    details_json TEXT NOT NULL,
    graded_at BIGINT NOT NULL
);

CREATE TABLE attempt_events (
    id TEXT PRIMARY KEY,
    attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    at BIGINT NOT NULL,
    details_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX idx_attempt_events ON attempt_events(attempt_id, at);

CREATE TABLE audit_logs (
    id TEXT PRIMARY KEY,
    actor_id TEXT,
    actor_name TEXT,
    action TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    details_json TEXT NOT NULL DEFAULT '{}',
    ip TEXT,
    created_at BIGINT NOT NULL
);
CREATE INDEX idx_audit_created ON audit_logs(created_at);
`
    },
    {
        // file gốc tải lên được lưu trong CSDL (không phụ thuộc ổ đĩa máy chủ, ví dụ dịch vụ có ổ đĩa tạm thời);
        // các file cũ (data NULL) vẫn đọc từ DATA_DIR/uploads
        version: 2,
        sql: `ALTER TABLE uploads ADD COLUMN data {BLOB};`
    }
];

export async function migrate(db: Db): Promise<void> {
    await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at BIGINT NOT NULL)');
    const done = new Set((await db.all<{ version: number }>('SELECT version FROM schema_migrations')).map((r) => Number(r.version)));
    for (const m of MIGRATIONS) {
        if (done.has(m.version)) continue;
        const sql = m.sql.replace(/\{BLOB\}/g, db.kind === 'postgres' ? 'BYTEA' : 'BLOB');
        await db.tx(async (trx) => {
            await trx.exec(sql);
            await trx.run('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', [m.version, Date.now()]);
        });
    }
}
