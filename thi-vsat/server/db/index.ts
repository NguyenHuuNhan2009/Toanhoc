// Lớp truy cập cơ sở dữ liệu tối giản, chạy được với:
//   - SQLite tích hợp sẵn trong Node (node:sqlite) — mặc định, không cần cài đặt gì.
//   - PostgreSQL (thư viện pg) — khi đặt biến môi trường DATABASE_URL.
// Câu lệnh SQL viết một lần với dấu "?" làm tham số; với PostgreSQL tự đổi sang $1, $2, ...
import fs from 'node:fs';
import path from 'node:path';

export type Param = string | number | boolean | null | undefined | Buffer | Uint8Array;

export interface Db {
    kind: 'sqlite' | 'postgres';
    all<T = Record<string, unknown>>(sql: string, params?: Param[]): Promise<T[]>;
    get<T = Record<string, unknown>>(sql: string, params?: Param[]): Promise<T | undefined>;
    run(sql: string, params?: Param[]): Promise<{ changes: number }>;
    exec(sql: string): Promise<void>;
    /** Chạy fn trong một giao dịch: lỗi thì hoàn tác toàn bộ */
    tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
    close(): Promise<void>;
}

function normParams(params: Param[] = []): (string | number | null | Buffer | Uint8Array)[] {
    return params.map((p) => {
        if (p === undefined || p === null) return null;
        if (typeof p === 'boolean') return p ? 1 : 0;
        return p;
    });
}

function normRow<T>(row: unknown): T {
    if (!row || typeof row !== 'object') return row as T;
    const r = row as Record<string, unknown>;
    for (const k of Object.keys(r)) {
        const v = r[k];
        if (v instanceof Uint8Array && !Buffer.isBuffer(v)) r[k] = Buffer.from(v);
        else if (typeof v === 'bigint') r[k] = Number(v);
    }
    return r as T;
}

/** Khoá tuần tự: SQLite chỉ có một kết nối, giao dịch không được chen ngang */
class Mutex {
    private last: Promise<void> = Promise.resolve();
    async lock(): Promise<() => void> {
        let release!: () => void;
        const next = new Promise<void>((r) => (release = r));
        const prev = this.last;
        this.last = prev.then(() => next);
        await prev;
        return release;
    }
}

export async function openSqlite(file: string): Promise<Db> {
    const { DatabaseSync } = await import('node:sqlite');
    if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
    const raw = new DatabaseSync(file);
    raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;');
    const mutex = new Mutex();
    const stmtCache = new Map<string, ReturnType<typeof raw.prepare>>();
    const prep = (sql: string) => {
        let s = stmtCache.get(sql);
        if (!s) {
            s = raw.prepare(sql);
            stmtCache.set(sql, s);
        }
        return s;
    };

    const direct = {
        all: <T>(sql: string, params?: Param[]) => prep(sql).all(...normParams(params)).map((r) => normRow<T>(r)),
        get: <T>(sql: string, params?: Param[]) => {
            const r = prep(sql).get(...normParams(params));
            return r === undefined ? undefined : normRow<T>(r);
        },
        run: (sql: string, params?: Param[]) => {
            const r = prep(sql).run(...normParams(params));
            return { changes: Number(r.changes) };
        }
    };

    const inner: Db = {
        kind: 'sqlite',
        all: async (sql, params) => direct.all(sql, params),
        get: async (sql, params) => direct.get(sql, params),
        run: async (sql, params) => direct.run(sql, params),
        exec: async (sql) => raw.exec(sql),
        tx: async (fn) => fn(inner),
        close: async () => {}
    };

    const locked = async <T>(fn: () => T | Promise<T>): Promise<T> => {
        const release = await mutex.lock();
        try {
            return await fn();
        } finally {
            release();
        }
    };

    return {
        kind: 'sqlite',
        all: (sql, params) => locked(() => direct.all(sql, params)),
        get: (sql, params) => locked(() => direct.get(sql, params)),
        run: (sql, params) => locked(() => direct.run(sql, params)),
        exec: (sql) => locked(() => raw.exec(sql)),
        tx: (fn) =>
            locked(async () => {
                raw.exec('BEGIN IMMEDIATE');
                try {
                    const result = await fn(inner);
                    raw.exec('COMMIT');
                    return result;
                } catch (err) {
                    try {
                        raw.exec('ROLLBACK');
                    } catch {
                        /* đã hoàn tác */
                    }
                    throw err;
                }
            }),
        close: async () => {
            const release = await mutex.lock();
            try {
                raw.close();
            } finally {
                release();
            }
        }
    };
}

function toPg(sql: string): string {
    let i = 0;
    return sql.replace(/\?/g, () => `$${++i}`);
}

export async function openPostgres(url: string): Promise<Db> {
    const pg = (await import('pg')).default;
    pg.types.setTypeParser(20, (v: string) => Number(v)); // BIGINT -> number (mốc thời gian mili giây)
    const ssl = /sslmode=require/.test(url) || process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined;
    const pool = new pg.Pool({ connectionString: url, max: 10, ssl });

    type Q = { query: (sql: string, params: unknown[]) => Promise<{ rows: unknown[]; rowCount: number | null }> };
    const make = (q: Q, inTx: boolean): Db => {
        const db: Db = {
            kind: 'postgres',
            all: async <T>(sql: string, params?: Param[]) => (await q.query(toPg(sql), normParams(params))).rows.map((r) => normRow<T>(r)),
            get: async <T>(sql: string, params?: Param[]) => {
                const r = (await q.query(toPg(sql), normParams(params))).rows[0];
                return r === undefined ? undefined : normRow<T>(r);
            },
            run: async (sql, params) => ({ changes: (await q.query(toPg(sql), normParams(params))).rowCount ?? 0 }),
            exec: async (sql) => {
                await q.query(sql, []);
            },
            tx: async (fn) => {
                if (inTx) return fn(db);
                const client = await pool.connect();
                try {
                    await client.query('BEGIN');
                    const result = await fn(make(client as unknown as Q, true));
                    await client.query('COMMIT');
                    return result;
                } catch (err) {
                    await client.query('ROLLBACK').catch(() => {});
                    throw err;
                } finally {
                    client.release();
                }
            },
            close: async () => {
                if (!inTx) await pool.end();
            }
        };
        return db;
    };
    return make(pool as unknown as Q, false);
}
