/* Lưu file nhạc và ảnh bìa ngay trên trình duyệt (IndexedDB) để danh sách phát
   còn nguyên sau khi tải lại trang. Không có gì được gửi lên máy chủ. */

const DB_NAME = 'nova-music';
const STORE = 'files';

export interface StoredFile {
    blob: Blob;
    cover?: Blob;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB không khả dụng'));
            return;
        }
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('Không mở được IndexedDB'));
        req.onblocked = () => reject(new Error('IndexedDB đang bị khoá'));
    }).catch((err) => {
        dbPromise = null;
        throw err;
    });
    return dbPromise;
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return open().then(
        (db) =>
            new Promise<T>((resolve, reject) => {
                const tx = db.transaction(STORE, mode);
                const req = fn(tx.objectStore(STORE));
                tx.oncomplete = () => resolve(req.result);
                tx.onerror = () => reject(tx.error ?? req.error);
                tx.onabort = () => reject(tx.error ?? new Error('Giao dịch IndexedDB bị huỷ'));
            })
    );
}

export const idb = {
    put: (id: string, value: StoredFile) => run('readwrite', (s) => s.put(value, id)).then(() => true),
    get: (id: string) => run<StoredFile | undefined>('readonly', (s) => s.get(id)),
    remove: (id: string) => run('readwrite', (s) => s.delete(id)).then(() => true),
    clear: () => run('readwrite', (s) => s.clear()).then(() => true),
    keys: () => run<IDBValidKey[]>('readonly', (s) => s.getAllKeys()).then((k) => k.map(String))
};

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
    try {
        if (!navigator.storage?.estimate) return null;
        const e = await navigator.storage.estimate();
        return { usage: e.usage ?? 0, quota: e.quota ?? 0 };
    } catch {
        return null;
    }
}
