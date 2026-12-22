// Lưu dự án vào IndexedDB của trình duyệt (không gửi lên máy chủ).

import type { GeoDoc } from '../geometry-core/types';
import type { CatalogCategory } from '../solids/catalog';

export interface ProjectRecord {
    id: string;
    name: string;
    doc: GeoDoc;
    createdAt: number;
    updatedAt: number;
    /** ảnh xem trước SVG cho giao diện sáng và tối (dự án lưu từ bản cũ chỉ có bản sáng) */
    thumb?: string;
    thumbDark?: string;
    /** nhóm hình, để tô thẻ cùng màu với thư viện */
    cat?: CatalogCategory;
}

export type ProjectMeta = Omit<ProjectRecord, 'doc'> & { objects: number };

const DB_NAME = 'master-geometry-3d';
const STORE = 'projects';
let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') return reject(new Error('Trình duyệt không hỗ trợ IndexedDB'));
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE)) {
                const s = db.createObjectStore(STORE, { keyPath: 'id' });
                s.createIndex('updatedAt', 'updatedAt');
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('Không mở được cơ sở dữ liệu'));
    });
    dbp.catch(() => (dbp = null));
    return dbp;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return open().then(
        (db) =>
            new Promise<T>((resolve, reject) => {
                const t = db.transaction(STORE, mode);
                const req = fn(t.objectStore(STORE));
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error ?? new Error('Lỗi cơ sở dữ liệu'));
            })
    );
}

export function newProjectId(): string {
    return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export async function saveProject(p: ProjectRecord): Promise<void> {
    await tx('readwrite', (s) => s.put(p));
}

export async function getProject(id: string): Promise<ProjectRecord | undefined> {
    return tx('readonly', (s) => s.get(id) as IDBRequest<ProjectRecord | undefined>);
}

export async function deleteProject(id: string): Promise<void> {
    await tx('readwrite', (s) => s.delete(id));
}

export async function listProjects(): Promise<ProjectMeta[]> {
    const all = await tx('readonly', (s) => s.getAll() as IDBRequest<ProjectRecord[]>);
    return all
        .map(({ doc, ...m }) => ({ ...m, objects: doc?.order?.length ?? 0 }))
        .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function duplicateProject(id: string): Promise<ProjectRecord | null> {
    const p = await getProject(id);
    if (!p) return null;
    const now = Date.now();
    const copy: ProjectRecord = { ...p, id: newProjectId(), name: `${p.name} (bản sao)`, doc: { ...p.doc, name: `${p.name} (bản sao)` }, createdAt: now, updatedAt: now };
    await saveProject(copy);
    return copy;
}

const LAST_KEY = 'mg3d:last';
export function setLastProject(id: string | null) {
    try {
        if (id) localStorage.setItem(LAST_KEY, id);
        else localStorage.removeItem(LAST_KEY);
    } catch {
        /* bỏ qua */
    }
}
export function getLastProject(): string | null {
    try {
        return localStorage.getItem(LAST_KEY);
    } catch {
        return null;
    }
}
