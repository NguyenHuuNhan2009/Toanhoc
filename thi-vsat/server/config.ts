import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(here, '..');

function bool(v: string | undefined, def: boolean): boolean {
    if (v === undefined || v === '') return def;
    return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}

function num(v: string | undefined, def: number): number {
    const n = Number(v);
    return v !== undefined && v !== '' && Number.isFinite(n) ? n : def;
}

export interface Config {
    env: 'development' | 'production' | 'test';
    port: number;
    host: string;
    dataDir: string;
    databaseUrl: string | null;
    sqlitePath: string;
    cookieSecure: boolean;
    sessionTtlMs: number;
    uploadMaxBytes: number;
    imageMaxBytes: number;
    registrationOpen: boolean;
    trustProxy: boolean;
    ocrEnabled: boolean;
    ocrLangs: string[];
    adminUsername: string | null;
    adminPassword: string | null;
    adminResetPassword: boolean;
    sweepIntervalMs: number;
    clientDist: string;
}

export function loadConfig(overrides: Partial<Config> = {}): Config {
    const e = process.env;
    const env = (e.NODE_ENV === 'production' ? 'production' : e.NODE_ENV === 'test' ? 'test' : 'development') as Config['env'];
    const dataDir = path.resolve(ROOT_DIR, e.DATA_DIR || 'data');
    const cfg: Config = {
        env,
        port: num(e.PORT, 3100),
        host: e.HOST || '0.0.0.0',
        dataDir,
        databaseUrl: e.DATABASE_URL || null,
        sqlitePath: e.SQLITE_PATH ? path.resolve(ROOT_DIR, e.SQLITE_PATH) : path.join(dataDir, 'vsat.db'),
        cookieSecure: bool(e.COOKIE_SECURE, env === 'production'),
        sessionTtlMs: num(e.SESSION_TTL_HOURS, 12) * 3600 * 1000,
        uploadMaxBytes: num(e.UPLOAD_MAX_MB, 25) * 1024 * 1024,
        imageMaxBytes: num(e.IMAGE_MAX_MB, 8) * 1024 * 1024,
        registrationOpen: bool(e.REGISTRATION_OPEN, true),
        trustProxy: bool(e.TRUST_PROXY, false),
        ocrEnabled: bool(e.OCR_ENABLED, true),
        ocrLangs: (e.OCR_LANGS || 'vie+eng').split('+').map((s) => s.trim()).filter(Boolean),
        adminUsername: e.ADMIN_USERNAME || null,
        adminPassword: e.ADMIN_PASSWORD || null,
        adminResetPassword: bool(e.ADMIN_RESET_PASSWORD, false),
        sweepIntervalMs: num(e.SWEEP_INTERVAL_MS, 15000),
        clientDist: path.join(ROOT_DIR, 'dist', 'client')
    };
    return { ...cfg, ...overrides };
}
