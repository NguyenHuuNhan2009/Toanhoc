/* Nơi gắn trình phát nhúng chính thức (YouTube / Spotify).
   Khung nhúng luôn hiển thị rõ ràng trên màn hình khi đang dùng, đúng điều khoản của nền tảng. */

type EmbedKind = 'youtube' | 'spotify';

const hosts: Partial<Record<EmbedKind, HTMLElement>> = {};
const waiters: Partial<Record<EmbedKind, ((el: HTMLElement) => void)[]>> = {};

export function registerEmbedHost(kind: EmbedKind, el: HTMLElement | null) {
    if (el) {
        hosts[kind] = el;
        waiters[kind]?.splice(0).forEach((fn) => fn(el));
    } else delete hosts[kind];
}

export function getEmbedHost(kind: EmbedKind, timeoutMs = 3000): Promise<HTMLElement> {
    const el = hosts[kind];
    if (el) return Promise.resolve(el);
    return new Promise((resolve, reject) => {
        const list = (waiters[kind] ??= []);
        const t = setTimeout(() => {
            const i = list.indexOf(done);
            if (i >= 0) list.splice(i, 1);
            reject(new Error('Không tìm thấy khung nhúng'));
        }, timeoutMs);
        function done(e: HTMLElement) {
            clearTimeout(t);
            resolve(e);
        }
        list.push(done);
    });
}

/** Tạo một nút con mới để API của nền tảng thay bằng iframe (React không quản lý nút này) */
export function createMount(host: HTMLElement): HTMLElement {
    host.replaceChildren();
    const div = document.createElement('div');
    div.className = 'nova-embed-mount';
    host.appendChild(div);
    return div;
}
