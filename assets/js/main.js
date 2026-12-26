/* =====================================================================
   NGUYỄN HỮU NHÂN — PORTFOLIO · Tương tác giao diện
   ---------------------------------------------------------------------
   • Dựng nội dung Kỹ năng / Dự án / Liên hệ từ data.js
   • Giao diện sáng/tối, thanh điều hướng thông minh, menu điện thoại
   • Scroll reveal, parallax, thẻ nghiêng 3D, nút từ tính, con trỏ riêng
   • Nạp hệ vành đai vũ trụ (orbital.js) và nối nó với cuộn / con trỏ
   ===================================================================== */
import { site, skills, projects, contact, solids } from './data.js';
import { icon } from './icons.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const root = document.documentElement;

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const esc = (v = '') => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const isExternal = (href) => /^https?:\/\//i.test(href);

let orbit = null;
let cursorLabel = null; // con trỏ tuỳ biến: hiện nhãn chữ (vd. "Đi tới") khi trỏ vào vật thể 3D
let nameTilt = null; // (fx, fy) ∈ [−0,5; 0,5]: nghiêng tên — dùng chung cho chuột và cảm biến nghiêng
// rung rất nhẹ khi chạm vào thứ "có hồn" (Android; iPhone bỏ qua)
const haptic = (ms = 10) => {
    if (reduceMotion || !navigator.vibrate) return;
    try {
        navigator.vibrate(ms);
    } catch (e) {
        /* không hỗ trợ */
    }
};
// sân chơi Toán phát giá trị m cho các cảnh 3D (mặt cong) lắng nghe
const labListeners = [];
let labM = 0;

/* ---------------------------------------------------------------------
   1. Nội dung từ data.js
   --------------------------------------------------------------------- */
function renderIcons() {
    $$('[data-icon]').forEach((el) => {
        el.innerHTML = icon(el.dataset.icon);
    });
}

function renderSkills() {
    const grid = $('#skillsGrid');
    if (!grid) return;
    grid.innerHTML = skills
        .map(
            (s, i) => `
        <li class="tile" data-tilt="7" data-reveal style="--d:${i % 3}">
            <div class="tile__glass" aria-hidden="true"></div>
            <div class="tile__body">
                <div class="tile__top">
                    <span class="tile__num">${String(i + 1).padStart(2, '0')}</span>
                    <span class="tile__icon">${icon(s.icon)}</span>
                </div>
                <div>
                    <h3>${esc(s.name)}</h3>
                    <p>${esc(s.text)}</p>
                </div>
                <span class="tile__status">Đang học &amp; phát triển</span>
            </div>
        </li>`
        )
        .join('');
}

function renderProjects() {
    const gallery = $('#gallery');
    if (!gallery) return;
    gallery.innerHTML = projects
        .map((p, i) => {
            const n = String(i + 1).padStart(2, '0');
            const media = p.image
                ? `<img src="${esc(p.image)}" alt="${esc(p.imageAlt || '')}" loading="lazy" decoding="async" width="1280" height="800" />`
                : `<div class="project__placeholder" aria-hidden="true"><span>Sắp ra mắt</span></div>`;
            const tags = (p.tags || []).map((t) => `<li>${esc(t)}</li>`).join('');
            const ext = p.href && isExternal(p.href) ? ' target="_blank" rel="noopener noreferrer"' : '';
            const title = p.href ? `<a class="project__link" href="${esc(p.href)}"${ext}>${esc(p.title)}</a>` : esc(p.title);
            const extras = (p.links || [])
                .map((l) => `<a class="project__extra" href="${esc(l.href)}"${isExternal(l.href) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${icon('play')}${esc(l.label)}</a>`)
                .join('');
            const open = p.href ? `<span class="project__open" aria-hidden="true">Mở dự án ${icon('arrowUpRight')}</span>` : '';
            return `
        <article class="project${p.sample ? ' project--sample' : ''}" data-tilt="5" data-reveal style="--d:${i % 2}"${p.href ? ' data-cursor="Mở"' : ''}>
            <div class="project__frame" aria-hidden="true"></div>
            <div class="project__inner">
                <div class="project__media">${media}<span class="project__shine" aria-hidden="true"></span></div>
                <div class="project__info">
                    <p class="project__meta"><b>${n}</b><span>${esc(p.kind || '')}</span></p>
                    <h3 class="project__title">${title}</h3>
                    <p class="project__desc">${esc(p.description)}</p>
                    <div class="project__foot">
                        <ul class="project__tags" aria-label="Công nghệ">${tags}</ul>
                        <div class="project__actions">${extras}${open}</div>
                    </div>
                </div>
            </div>
        </article>`;
        })
        .join('');
}

function renderContact() {
    const list = $('#channels');
    const primaryBtn = $('#contactPrimary');
    const channels = contact.channels.filter((c) => c.href);
    const primary = channels.find((c) => c.id === contact.primary) || channels[0];

    if (primaryBtn) {
        if (primary) {
            primaryBtn.href = primary.href;
            primaryBtn.setAttribute('aria-label', `Kết nối với tôi qua ${primary.label}`);
            if (!isExternal(primary.href)) primaryBtn.removeAttribute('target');
        } else {
            // chưa có kênh nào: nút chuyển thành "chia sẻ trang"
            primaryBtn.href = '#contact';
            primaryBtn.removeAttribute('target');
            primaryBtn.dataset.share = '';
        }
    }

    if (!list) return;
    const items = channels.map((c) => {
        const ext = isExternal(c.href) ? ' target="_blank" rel="noopener noreferrer"' : '';
        const handle = c.handle ? ` <small>${esc(c.handle)}</small>` : '';
        return `<li><a href="${esc(c.href)}"${ext}>${esc(c.label)}${handle}${icon('arrowUpRight')}</a></li>`;
    });
    items.push(`<li><button type="button" data-share>Chia sẻ trang này${icon('arrowUpRight')}</button></li>`);
    list.innerHTML = items.join('');
}

/* ---------------------------------------------------------------------
   2. Giao diện sáng / tối
   --------------------------------------------------------------------- */
function currentTheme() {
    return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function syncThemeUI() {
    const t = currentTheme();
    const btn = $('#themeToggle');
    if (btn) btn.setAttribute('aria-label', t === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối');
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#080913' : '#f3efe7');
}

function initTheme() {
    syncThemeUI();
    const btn = $('#themeToggle');
    btn?.addEventListener('click', (e) => {
        const next = currentTheme() === 'dark' ? 'light' : 'dark';
        const apply = () => {
            root.setAttribute('data-theme', next);
            try {
                localStorage.setItem('nhn-theme', next);
            } catch (err) {
                /* trình duyệt chặn lưu trữ: vẫn đổi giao diện cho phiên này */
            }
            syncThemeUI();
            orbit?.setTheme(next);
        };

        // Trình duyệt không hỗ trợ View Transitions (hoặc giảm chuyển động): chuyển màu mềm
        if (!document.startViewTransition || reduceMotion) {
            root.classList.add('theme-anim');
            apply();
            window.setTimeout(() => root.classList.remove('theme-anim'), 700);
            return;
        }
        // Tâm vòng tròn: điểm bấm (bàn phím → giữa nút)
        const r = btn.getBoundingClientRect();
        const x = e.clientX || r.left + r.width / 2;
        const y = e.clientY || r.top + r.height / 2;
        const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
        const vt = document.startViewTransition(apply);
        vt.ready
            .then(() => {
                root.animate(
                    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
                    { duration: 800, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' }
                );
            })
            .catch(() => {});
    });
}

/* ---------------------------------------------------------------------
   3. Điều hướng: ẩn khi cuộn xuống, hiện khi cuộn lên; mục đang xem
   --------------------------------------------------------------------- */
function initNav() {
    const nav = $('#nav');
    const links = $$('[data-nav], [data-rail]');
    let lastY = window.scrollY;

    const onScroll = () => {
        const y = window.scrollY;
        nav.classList.toggle('is-scrolled', y > 30);
        const menuOpen = root.classList.contains('menu-open');
        // Bàn di chuột thường chỉ cuộn 1–2 px mỗi lần. Cộng dồn trước khi đổi trạng thái.
        if (menuOpen || y <= 160 || nav.querySelector(':focus-visible')) nav.classList.remove('is-hidden');
        else if (Math.abs(y - lastY) < 8) return;
        else nav.classList.toggle('is-hidden', y > lastY);
        lastY = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    nav.addEventListener('focusin', () => nav.classList.remove('is-hidden'));
    // đưa chuột lên mép trên màn hình: thanh điều hướng hiện lại
    window.addEventListener(
        'pointermove',
        (e) => {
            if (e.pointerType === 'mouse' && e.clientY < 80) nav.classList.remove('is-hidden');
        },
        { passive: true }
    );

    const io = new IntersectionObserver(
        (entries) => {
            entries.forEach((e) => {
                if (!e.isIntersecting) return;
                links.forEach((a) => a.setAttribute('aria-current', String((a.dataset.nav || a.dataset.rail) === e.target.id)));
            });
        },
        { rootMargin: '-45% 0px -50% 0px' }
    );
    ['top', 'about', 'interests', 'skills', 'projects', 'contact'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) io.observe(el);
    });
}

function initMenu() {
    const btn = $('#menuToggle');
    const menu = $('#menu');
    if (!btn || !menu) return;
    let timer = 0;

    const open = () => {
        window.clearTimeout(timer);
        menu.hidden = false;
        root.classList.add('menu-open');
        btn.setAttribute('aria-expanded', 'true');
        btn.setAttribute('aria-label', 'Đóng menu');
        requestAnimationFrame(() => menu.classList.add('is-open'));
        document.body.style.overflow = 'hidden';
    };
    const close = (focusBtn = false) => {
        menu.classList.remove('is-open');
        root.classList.remove('menu-open');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-label', 'Mở menu');
        document.body.style.overflow = '';
        timer = window.setTimeout(() => (menu.hidden = true), 500);
        if (focusBtn) btn.focus();
    };

    btn.addEventListener('click', () => (btn.getAttribute('aria-expanded') === 'true' ? close() : open()));
    $$('a', menu).forEach((a) => a.addEventListener('click', () => close()));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') close(true);
    });
    window.addEventListener('resize', () => {
        if (window.innerWidth > 900 && btn.getAttribute('aria-expanded') === 'true') close();
    });
}

/* ---------------------------------------------------------------------
   4. Hiệu ứng xuất hiện khi cuộn
   --------------------------------------------------------------------- */
function initReveal() {
    const items = $$('[data-reveal]');
    if (reduceMotion || !('IntersectionObserver' in window)) {
        items.forEach((el) => el.classList.add('is-in'));
        return;
    }
    const io = new IntersectionObserver(
        (entries) => {
            entries.forEach((e) => {
                if (!e.isIntersecting) return;
                e.target.classList.add('is-in');
                $$('[data-scramble]', e.target).forEach((el) => runScramble(el));
                io.unobserve(e.target);
            });
        },
        { rootMargin: '0px 0px -10% 0px', threshold: 0.12 }
    );
    items.forEach((el) => io.observe(el));
}

/* ---------------------------------------------------------------------
   5. Thẻ nghiêng 3D theo con trỏ (+ ánh sáng phản chiếu)
   --------------------------------------------------------------------- */
function initTilt() {
    if (!finePointer || reduceMotion) return;
    $$('[data-tilt]').forEach((el) => {
        const max = parseFloat(el.dataset.tilt) || 8;
        let raf = 0;
        let px = 0.5, py = 0.5;
        const apply = () => {
            raf = 0;
            el.style.setProperty('--ry', `${((px - 0.5) * 2 * max).toFixed(2)}deg`);
            el.style.setProperty('--rx', `${(-(py - 0.5) * 2 * max).toFixed(2)}deg`);
            el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
            el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        };
        el.addEventListener('pointerenter', () => el.classList.add('is-tilting'));
        el.addEventListener('pointermove', (e) => {
            if (e.pointerType !== 'mouse') return;
            const r = el.getBoundingClientRect();
            px = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
            py = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
            if (!raf) raf = requestAnimationFrame(apply);
        });
        el.addEventListener('pointerleave', () => {
            el.classList.remove('is-tilting');
            el.style.setProperty('--rx', '0deg');
            el.style.setProperty('--ry', '0deg');
        });
    });
}

/* ---------------------------------------------------------------------
   6. Nút từ tính — hút nhẹ theo con trỏ
   --------------------------------------------------------------------- */
function initMagnetic() {
    if (!finePointer || reduceMotion) return;
    $$('[data-magnetic]').forEach((el) => {
        const strength = parseFloat(el.dataset.magnetic) || 0.16;
        const label = $('.btn__label', el);
        el.addEventListener('pointermove', (e) => {
            if (e.pointerType !== 'mouse') return;
            const r = el.getBoundingClientRect();
            const dx = e.clientX - (r.left + r.width / 2);
            const dy = e.clientY - (r.top + r.height / 2);
            el.classList.add('is-magnet-active');
            el.style.transform = `translate3d(${(dx * strength).toFixed(1)}px, ${(dy * strength).toFixed(1)}px, 0)`;
            if (label) label.style.transform = `translate3d(${(dx * strength * 0.35).toFixed(1)}px, ${(dy * strength * 0.35).toFixed(1)}px, 0)`;
        });
        el.addEventListener('pointerleave', () => {
            el.classList.remove('is-magnet-active');
            el.style.transform = '';
            if (label) label.style.transform = '';
        });
    });
}

/* ---------------------------------------------------------------------
   7. Con trỏ tuỳ biến
   --------------------------------------------------------------------- */
function initCursor() {
    if (!finePointer || reduceMotion) return;
    const wrap = $('.cursor');
    const ring = $('.cursor__ring');
    const dot = $('.cursor__dot');
    const label = $('.cursor__label');
    if (!wrap) return;
    root.classList.add('has-cursor');

    let x = -100, y = -100, rx = -100, ry = -100;
    let running = false;

    const loop = () => {
        rx += (x - rx) * 0.2;
        ry += (y - ry) * 0.2;
        ring.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
        if (Math.abs(x - rx) + Math.abs(y - ry) > 0.2) requestAnimationFrame(loop);
        else running = false;
    };

    window.addEventListener(
        'pointermove',
        (e) => {
            if (e.pointerType !== 'mouse') return;
            if (e.clientX === 0 && e.clientY === 0 && !wrap.classList.contains('is-visible')) return;
            if (!wrap.classList.contains('is-visible')) {
                rx = e.clientX;
                ry = e.clientY;
                wrap.classList.add('is-visible');
            }
            x = e.clientX;
            y = e.clientY;
            dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
            if (!running) {
                running = true;
                requestAnimationFrame(loop);
            }
        },
        { passive: true }
    );
    document.documentElement.addEventListener('pointerleave', () => wrap.classList.remove('is-visible'));
    // mode 'link': vòng mở rộng (đã có ô chú thích riêng); có chữ: đĩa vàng kèm nhãn
    cursorLabel = (text, mode) => {
        wrap.classList.remove('is-label', 'is-link');
        if (mode === 'link') wrap.classList.add('is-link');
        else if (text) {
            label.textContent = text;
            wrap.classList.add('is-label');
        }
    };
    window.addEventListener('pointerdown', () => wrap.classList.add('is-down'));
    window.addEventListener('pointerup', () => wrap.classList.remove('is-down'));

    document.addEventListener('pointerover', (e) => {
        // Giữ con trỏ chính xác của trình duyệt trên biểu đồ, thanh trượt và vùng vẽ.
        wrap.classList.toggle('is-native', !!e.target.closest('.lab__stage, .solids__stage, .fourier__stage, input'));
        const labelled = e.target.closest('[data-cursor]');
        const interactive = e.target.closest('a, button');
        // thẻ dự án: cả thẻ là liên kết (nhãn "Mở"); nút phụ bên trong vẫn là liên kết thường
        const useLabel = labelled && (!interactive || interactive === labelled || interactive.classList.contains('project__link'));
        if (useLabel) {
            label.textContent = labelled.dataset.cursor;
            wrap.classList.add('is-label');
            wrap.classList.remove('is-link');
        } else if (interactive) {
            wrap.classList.add('is-link');
            wrap.classList.remove('is-label');
        } else {
            wrap.classList.remove('is-link', 'is-label');
        }
    });
}

/* ---------------------------------------------------------------------
   8. Cuộn: parallax các lớp nền + khung hình của hệ quỹ đạo
   --------------------------------------------------------------------- */
const SECTION_IDS = ['top', 'about', 'interests', 'skills', 'projects', 'contact'];
let anchors = [];

function measureAnchors() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    anchors = SECTION_IDS.map((id, i) => {
        const el = document.getElementById(id);
        if (!el) return i === 0 ? 0 : maxScroll;
        const top = el.getBoundingClientRect().top + window.scrollY;
        return Math.min(Math.max(0, top - window.innerHeight * 0.35), maxScroll);
    });
    anchors[0] = 0;
    anchors[anchors.length - 1] = Math.min(anchors[anchors.length - 1], maxScroll);
}

/* Giữ yên khung hình trong phần lớn mỗi khu vực, chỉ chuyển cảnh ở gần ranh giới
   (hệ quỹ đạo không trôi ngang qua chữ khi đang đọc) */
const HOLD = 0.5;
/* Vị trí cuộn liên tục theo khu vực (0 = Hero … 5 = Liên hệ), dùng cho thanh tiến trình */
function rawStage(y) {
    for (let i = 0; i < anchors.length - 1; i++) {
        const a = anchors[i], b = anchors[i + 1];
        if (y < b) return i + Math.max(0, Math.min(1, (y - a) / Math.max(1, b - a)));
    }
    return anchors.length - 1;
}

function stageFromScroll(y) {
    for (let i = 0; i < anchors.length - 1; i++) {
        const a = anchors[i], b = anchors[i + 1];
        if (y < b) {
            const t = Math.max(0, (y - a) / Math.max(1, b - a));
            // khu vực ngắn (Hero → Giới thiệu, Dự án → Liên hệ): chuyển liên tục
            const span = b - a;
            if (i === 0 || span < window.innerHeight * 1.2) return i + t;
            return i + Math.max(0, (t - HOLD) / (1 - HOLD));
        }
    }
    return anchors.length - 1;
}

function initScrollScene() {
    const layers = $$('[data-parallax]').map((el) => ({ el, speed: parseFloat(el.dataset.parallax) || 0, host: el.parentElement }));
    const railFill = $('#railFill');
    const progressFill = $('#progressFill');
    const railDots = $$('.rail__dot');
    let ticking = false;

    const update = () => {
        ticking = false;
        const vh = window.innerHeight;
        if (!reduceMotion) {
            layers.forEach(({ el, speed, host }) => {
                const r = host.getBoundingClientRect();
                if (r.bottom < -200 || r.top > vh + 200) return;
                // bằng 0 khi đầu khu vực ở 30% chiều cao màn hình; giới hạn để số nền không lấn sang khu vực khác
                const offset = Math.max(-140, Math.min(140, (r.top - vh * 0.3) * speed));
                el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
            });
        }
        const max = Math.max(1, document.documentElement.scrollHeight - vh);
        // Chữ ký và lõi bám đúng vị trí khi cuộn đến phần Liên hệ.
        const endOffset = Math.min(2, Math.max(0, (max - window.scrollY) * 2 / vh));
        orbit?.setStage(stageFromScroll(window.scrollY), endOffset);
        if (progressFill) {
            progressFill.style.transform = `scaleX(${Math.min(1, window.scrollY / max).toFixed(4)})`;
        }
        if (railFill) {
            const rs = rawStage(window.scrollY);
            railFill.style.transform = `scaleY(${(rs / (SECTION_IDS.length - 1)).toFixed(4)})`;
            railDots.forEach((d, i) => d.classList.toggle('is-passed', i <= rs + 0.001));
        }
    };
    const request = () => {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    };

    measureAnchors();
    update();
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', () => {
        measureAnchors();
        request();
    });
    window.addEventListener('load', () => {
        measureAnchors();
        request();
        updateFocus();
    });
    if (document.fonts?.ready) document.fonts.ready.then(() => {
        measureAnchors();
        request();
        updateFocus();
    });
    return request;
}

// Đo theo bố cục để chuyển động khi hiện chữ hoặc rê chuột không lệch tâm quỹ đạo.
function layoutCenterY(el) {
    let y = el.offsetHeight / 2;
    for (let node = el; node; node = node.offsetParent) y += node.offsetTop;
    return y;
}

/* Màn rộng có tâm riêng bên phải. Màn nhỏ giữ quỹ đạo phía sau tên. */
function updateFocus() {
    const name = $('#hero-title');
    const focus = $('.hero__focus');
    const orb = $('#contactPrimary');
    if (!name || !orbit) return;
    const vh = window.innerHeight;
    const clamp = (v) => Math.max(-0.8, Math.min(0.8, v));
    const split = !!focus?.getClientRects().length;
    const heroX = split ? (focus.getBoundingClientRect().left / window.innerWidth) * 2 - 1 : 0;
    const heroY = 1 - (layoutCenterY(split ? focus : name) / vh) * 2;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
    const endY = orb ? 1 - ((layoutCenterY(orb) - maxScroll) / vh) * 2 : 0;
    orbit.setFocus(clamp(heroY), clamp(endY), heroX);
    // vị trí khoảng trời cho chòm sao, tính tại lúc cuộn tới cuối trang
    const skyEl = $('#contactSky');
    if (skyEl && orbit.setSky) {
        const cy = layoutCenterY(skyEl) - maxScroll;
        orbit.setSky(1 - (cy / vh) * 2, (skyEl.offsetHeight / vh) * 2);
    }
}

/* ---------------------------------------------------------------------
   9. Hệ vành đai vũ trụ 3D
   --------------------------------------------------------------------- */
let webglSupported;
function webglAvailable() {
    if (webglSupported !== undefined) return webglSupported;
    try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        webglSupported = !!gl;
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
        return webglSupported;
    } catch (e) {
        return false;
    }
}

async function init3D(requestScroll) {
    const canvas = $('#cosmos');
    const fail = () => root.classList.add('no-webgl');
    if (!canvas || !webglAvailable()) return fail();

    try {
        const { createOrbital } = await import('./orbital.js');
        const small = window.innerWidth < 700;
        const lowPower = !finePointer || small || (navigator.hardwareConcurrency || 8) <= 4;

        orbit = createOrbital(canvas, {
            theme: currentTheme(),
            reducedMotion: reduceMotion,
            lowPower,
            beacons: BEACONS,
            clockOffsetMs: CLOCK_OFFSET
        });
        updateFocus();
        requestScroll();
        await orbit.ready;
        root.classList.add('has-3d');
        initOrbitMap();
        const toggle = $('#orbitToggle');
        if (toggle && !reduceMotion) {
            toggle.hidden = false;
            toggle.addEventListener('click', () => {
                const paused = root.classList.toggle('orbit-paused');
                orbit.setPaused(paused);
                if (paused) $('#piLayer')?.replaceChildren();
                toggle.title = paused ? 'Tiếp tục quỹ đạo' : 'Tạm dừng quỹ đạo';
                toggle.setAttribute('aria-label', toggle.title);
            });
        }

        // Con trỏ / ngón tay làm cả hệ nghiêng nhẹ
        if (!reduceMotion) {
            window.addEventListener(
                'pointermove',
                (e) => {
                    const nx = (e.clientX / window.innerWidth) * 2 - 1;
                    const ny = (e.clientY / window.innerHeight) * 2 - 1;
                    orbit.setPointer(nx, ny);
                },
                { passive: true }
            );
            document.documentElement.addEventListener('pointerleave', () => orbit.setPointer(0, 0));
        }
        window.addEventListener('resize', updateFocus);
    } catch (err) {
        console.warn('Không dựng được cảnh 3D, dùng bản dự phòng.', err);
        fail();
    }
}

/* ---------------------------------------------------------------------
   9a. Bản đồ quỹ đạo: mỗi điểm sáng là lối tắt tới một khu vực,
       bấm vào lõi cầu thì các chữ số của π tuôn ra
   --------------------------------------------------------------------- */
/* Đồng hồ quỹ đạo: xem thử một giờ khác bằng địa chỉ ?gio=05:40 (mặc định là giờ thật) */
const CLOCK_OFFSET = (() => {
    const m = /[?&]gio=(\d{1,2})[:h.-]?(\d{2})?/i.exec(location.search);
    if (!m) return 0;
    const now = new Date();
    const want = new Date(now);
    want.setHours(Math.min(23, Number(m[1])), Math.min(59, Number(m[2] || 0)), now.getSeconds(), now.getMilliseconds());
    return want.getTime() - now.getTime();
})();

function dayPhase(h) {
    if (h < 4) return 'Đêm sâu';
    if (h < 5.5) return 'Rạng đông';
    if (h < 7.5) return 'Bình minh';
    if (h < 11) return 'Buổi sáng';
    if (h < 13) return 'Ban trưa';
    if (h < 17) return 'Buổi chiều';
    if (h < 19) return 'Hoàng hôn';
    if (h < 22) return 'Buổi tối';
    return 'Đêm';
}

/* Màu quầng sáng quanh tên theo buổi: đêm xanh, bình minh hồng đào, ngày ấm, hoàng hôn hổ phách, tối tím */
function auraFor(h) {
    if (h < 4.5 || h >= 22) return ['rgba(120, 160, 255, 0.24)', 'rgba(140, 120, 255, 0.14)'];
    if (h < 7.5) return ['rgba(255, 170, 150, 0.24)', 'rgba(200, 150, 255, 0.14)'];
    if (h < 16) return ['rgba(255, 236, 205, 0.18)', 'rgba(170, 200, 255, 0.12)'];
    if (h < 19) return ['rgba(255, 165, 95, 0.26)', 'rgba(255, 120, 110, 0.14)'];
    return ['rgba(175, 145, 255, 0.24)', 'rgba(120, 165, 255, 0.14)'];
}

/* Tên: sao 4 cánh lấp lánh (vị trí ngẫu nhiên mỗi lần ghé) + nghiêng 3D theo con trỏ */
function initNameFx() {
    const name = $('#hero-title');
    if (!name) return;
    const STAR = '<svg viewBox="0 0 24 24"><path d="M12 0 13.6 10.4 24 12 13.6 13.6 12 24 10.4 13.6 0 12 10.4 10.4Z"/></svg>';
    const colors = ['#fff8ea', '#e6cf9c', '#cfe2ff', '#ffffff', '#f4e2b8'];
    const box = document.createElement('span');
    box.className = 'sparkles';
    box.setAttribute('aria-hidden', 'true');
    let html = '';
    const count = reduceMotion ? 0 : window.innerWidth < 640 ? 6 : 9;
    for (let i = 0; i < count; i++) {
        // phần lớn sao nằm sát mép chữ (trên / dưới / hai bên), vài ngôi chạm vào nét chữ như ánh kim loé
        const edge = Math.random();
        const x = edge < 0.5 ? 4 + Math.random() * 92 : edge < 0.75 ? Math.random() * 10 : 90 + Math.random() * 10;
        const y = edge < 0.5 ? (Math.random() < 0.5 ? Math.random() * 18 : 78 + Math.random() * 20) : 15 + Math.random() * 70;
        const size = 6 + Math.pow(Math.random(), 2) * 11;
        html += `<span class="sparkle" style="--x:${x.toFixed(1)}%;--y:${y.toFixed(1)}%;--s:${size.toFixed(0)}px;--c:${colors[i % colors.length]};--t:${(3.2 + Math.random() * 4).toFixed(2)}s;--dl:${(-Math.random() * 7).toFixed(2)}s">${STAR}</span>`;
    }
    box.innerHTML = html;
    name.appendChild(box);

    if (reduceMotion) return;
    const cur = { nx: 0, ny: 0, px: 0 };
    const tgt = { nx: 0, ny: 0, px: 0 };
    let raf = 0;
    const step = () => {
        raf = 0;
        cur.nx += (tgt.nx - cur.nx) * 0.08;
        cur.ny += (tgt.ny - cur.ny) * 0.08;
        cur.px += (tgt.px - cur.px) * 0.08;
        name.style.setProperty('--nx', `${cur.nx.toFixed(2)}deg`);
        name.style.setProperty('--ny', `${cur.ny.toFixed(2)}deg`);
        name.style.setProperty('--px', `${cur.px.toFixed(1)}%`);
        if (Math.abs(tgt.nx - cur.nx) + Math.abs(tgt.ny - cur.ny) + Math.abs(tgt.px - cur.px) > 0.02) raf = requestAnimationFrame(step);
    };
    nameTilt = (fx, fy, shift = true) => {
        tgt.nx = fx * 9;
        tgt.ny = -fy * 7;
        if (shift) tgt.px = fx * 36; // dải ngân hà trong chữ trượt theo (chỉ với chuột: đổi màu chữ = vẽ lại)
        if (!raf) raf = requestAnimationFrame(step);
    };
    if (!finePointer) return;
    window.addEventListener(
        'pointermove',
        (e) => {
            if (e.pointerType !== 'mouse' || window.scrollY > window.innerHeight || root.classList.contains('orbit-paused')) return;
            nameTilt(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5);
        },
        { passive: true }
    );
}

/* =====================================================================
   ĐIỆN THOẠI: cảm nhận đủ hiệu ứng không cần chuột
   ===================================================================== */

/* Cảm biến nghiêng: nghiêng máy → hệ quỹ đạo và tên nghiêng theo.
   iPhone cần người dùng cho phép một lần (nút "Bật hiệu ứng nghiêng"). */
function initMotion() {
    if (finePointer || reduceMotion || !('DeviceOrientationEvent' in window)) return;
    let base = null;
    let last = 0;
    let pfx = 0, pfy = 0;
    const onOrient = (e) => {
        if (e.beta == null || e.gamma == null) return;
        const now = performance.now();
        if (now - last < 33) return;
        last = now;
        if (base === null) base = e.beta;
        base += (e.beta - base) * 0.012; // tự cân theo tư thế cầm máy
        const fx = Math.max(-1, Math.min(1, e.gamma / 24));
        const fy = Math.max(-1, Math.min(1, (e.beta - base) / 24));
        // bỏ qua rung tay rất nhỏ
        if (Math.abs(fx - pfx) + Math.abs(fy - pfy) < 0.012) return;
        pfx = fx;
        pfy = fy;
        orbit?.setPointer(fx * 0.85, fy * 0.85);
        // điện thoại: chỉ xoay khối tên (card đồ hoạ tự làm), không trượt màu bên trong chữ
        if (window.scrollY < window.innerHeight) nameTilt?.(fx * 0.5, fy * 0.5, false);
    };
    // Lắng nghe ngay (Android gửi tín hiệu không cần xin quyền)
    let got = false;
    window.addEventListener(
        'deviceorientation',
        (e) => {
            if (e.beta != null && !got) {
                got = true;
                const chip = $('#motionChip');
                if (chip) chip.hidden = true; // tín hiệu đến muộn: không cần xin quyền nữa
            }
            onOrient(e);
        },
        { passive: true }
    );
    // iPhone: chỉ có tín hiệu sau khi người dùng cho phép → hiện nút xin quyền nếu 1,5 giây vẫn im lặng
    const DOE = window.DeviceOrientationEvent;
    if (typeof DOE.requestPermission !== 'function') return;
    window.setTimeout(() => {
        const chip = $('#motionChip');
        if (got || !chip) return;
        chip.hidden = false;
        chip.addEventListener('click', async () => {
            try {
                if ((await DOE.requestPermission()) === 'granted') {
                    haptic(12);
                    toast('Đã bật — thử nghiêng điện thoại xem');
                }
            } catch (err) {
                /* người dùng từ chối */
            }
            chip.hidden = true;
        });
    }, 1500);
}

/* Cuộn tới đâu, thẻ ở giữa màn hình "bừng sáng" tới đó (thay cho rê chuột) */
function initTouchFocus() {
    if (finePointer || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => entries.forEach((en) => en.target.classList.toggle('is-focus', en.isIntersecting)), {
        rootMargin: '-34% 0px -34% 0px'
    });
    $$('.card, .tile, .project, .interest__visual .scene').forEach((el) => io.observe(el));
}

/* Chạm vào thẻ: thẻ nghiêng 3D theo chỗ chạm, ánh sáng phản chiếu dưới ngón tay */
function initTouchPress() {
    if (finePointer || reduceMotion) return;
    document.addEventListener(
        'pointerdown',
        (e) => {
            if (e.pointerType === 'mouse') return;
            const el = e.target.closest('[data-tilt]:not([data-tilt-scene])');
            if (!el) return;
            const r = el.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width;
            const py = (e.clientY - r.top) / r.height;
            const max = (parseFloat(el.dataset.tilt) || 8) * 0.9;
            el.style.setProperty('--ry', `${((px - 0.5) * 2 * max).toFixed(2)}deg`);
            el.style.setProperty('--rx', `${(-(py - 0.5) * 2 * max).toFixed(2)}deg`);
            el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
            el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
            el.classList.add('is-press');
            const release = () => {
                el.classList.remove('is-press');
                el.style.removeProperty('--rx');
                el.style.removeProperty('--ry');
                window.removeEventListener('pointerup', release);
                window.removeEventListener('pointercancel', release);
            };
            window.addEventListener('pointerup', release);
            window.addEventListener('pointercancel', release);
        },
        { passive: true }
    );
}

/* Gợn sóng vàng lan ra từ chỗ chạm trên nút */
function initRipple() {
    if (finePointer || reduceMotion) return;
    const SEL = '.btn, .orb-btn, .lab__btn, .channels a, .channels button, .solids__tabs button, .lab__views button, .icon-btn, .nav__burger, .project__extra, .motion-chip';
    document.addEventListener(
        'pointerdown',
        (e) => {
            if (e.pointerType === 'mouse') return;
            const el = e.target.closest(SEL);
            if (!el) return;
            const r = el.getBoundingClientRect();
            const wrap = document.createElement('span');
            wrap.className = 'ripple';
            const dot = document.createElement('i');
            const size = Math.max(r.width, r.height) * 2.4;
            dot.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;width:${size}px;height:${size}px`;
            wrap.appendChild(dot);
            el.appendChild(wrap);
            dot.addEventListener('animationend', () => wrap.remove());
        },
        { passive: true }
    );
}

/* Quầng sáng mờ đi theo ngón tay (thay cho con trỏ tuỳ biến) */
function initTouchGlow() {
    if (finePointer || reduceMotion) return;
    const g = document.createElement('div');
    g.className = 'touch-glow';
    g.setAttribute('aria-hidden', 'true');
    document.body.appendChild(g);
    const move = (e) => {
        if (e.pointerType === 'mouse') return;
        g.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    };
    window.addEventListener(
        'pointerdown',
        (e) => {
            if (e.pointerType === 'mouse') return;
            move(e);
            g.classList.add('is-on');
        },
        { passive: true }
    );
    window.addEventListener('pointermove', move, { passive: true });
    const off = () => g.classList.remove('is-on');
    window.addEventListener('pointerup', off);
    window.addEventListener('pointercancel', off);
}

function initClockHud() {
    const clockEl = $('#hudClock');
    const phaseEl = $('#hudPhase');
    if (!clockEl) return;
    const pad = (n) => String(n).padStart(2, '0');
    let lastAura = '';
    const tick = () => {
        const d = new Date(Date.now() + CLOCK_OFFSET);
        clockEl.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        const h = d.getHours() + d.getMinutes() / 60;
        phaseEl.textContent = dayPhase(h);
        const [a1, a2] = auraFor(h);
        if (a1 !== lastAura) {
            root.style.setProperty('--aura-1', a1);
            root.style.setProperty('--aura-2', a2);
            lastAura = a1;
        }
    };
    tick();
    window.setInterval(tick, 1000);
}

// chỉ số vòng (trong RINGS của orbital.js) → khu vực
const BEACONS ={ 0: 'about', 1: 'interests', 2: 'skills', 3: 'projects', 6: 'contact' };
const SECTION_LABEL = {
    about: ['01', 'Giới thiệu'],
    interests: ['02', 'Sở thích'],
    skills: ['03', 'Kỹ năng'],
    projects: ['04', 'Dự án'],
    contact: ['05', 'Liên hệ']
};
const PI_DIGITS = '3.14159265358979323846264338327950288419716939937510582097494459230781640628620899';

function piBurst(x, y) {
    toast('π = 3,14159 26535 89793 23846 26433 83279 50288…', 4200);
    if (reduceMotion || root.classList.contains('orbit-paused')) return;
    const layer = $('#piLayer');
    if (!layer) return;
    layer.replaceChildren();
    // Vành số nghiêng cùng quỹ đạo, chừa chỗ cho phần giới thiệu và thanh điều hướng.
    const split = !!$('.hero__focus')?.getClientRects().length;
    const radius = Math.min(window.innerWidth * (split ? 0.18 : 0.4), window.innerHeight * 0.38, 330);
    const digits = PI_DIGITS.slice(0, split ? 37 : 20).replace('.', ',');
    const add = (text, cls, frames, delay) => {
        const el = document.createElement('span');
        el.className = cls;
        el.textContent = text;
        layer.appendChild(el);
        const anim = el.animate(frames, { duration: 2300, delay, fill: 'both' });
        anim.onfinish = () => el.remove();
    };
    layer.style.left = x + 'px';
    layer.style.top = y + 'px';
    if (split) {
        add('π', 'pi-symbol', [
            { opacity: 0, transform: 'scale(0.55)' },
            { opacity: 1, transform: 'scale(1)', offset: 0.2 },
            { opacity: 1, transform: 'scale(1.04)', offset: 0.76 },
            { opacity: 0, transform: 'scale(1.22)' }
        ], 0);
    }
    Array.from(digits).forEach((ch, i) => {
        const a = i / digits.length * Math.PI * 2 - Math.PI / 2;
        const at = (d, angle, scale) => {
            const dx = Math.cos(a + angle) * radius * d;
            const dy = Math.sin(a + angle) * radius * d * 0.74;
            return `translate(${dx}px, ${dy - dx * 0.24}px) scale(${scale})`;
        };
        add(ch, 'pi-digit' + (i % 5 === 1 || i === 0 ? ' is-ivory' : ''), [
            { transform: at(0.32, -0.65, 0.4), opacity: 0, easing: 'ease-out' },
            { transform: at(0.92, -0.1, 1), opacity: 1, offset: 0.26 },
            { transform: at(1, 0.12, 1), opacity: 1, offset: 0.72, easing: 'ease-in' },
            { transform: at(1.15, 0.44, 0.8), opacity: 0 }
        ], i * 17);
    });
}

function initOrbitMap() {
    if (!orbit) return;
    const piLayer = $('#piLayer');
    const trigger = $('#piTrigger');
    trigger.hidden = false;
    trigger.addEventListener('click', () => {
        const center = orbit.coreScreen();
        orbit.pulse();
        piBurst(center.x, center.y);
    });
    const tip = $('#orbitTip');
    const tipIdx = $('#orbitTipIdx');
    const tipText = $('#orbitTipText');
    let hovered = null, onCore = false, raf = 0, tapTimer = 0;

    // chỉ hoạt động ở màn mở đầu, và không giành thao tác của nút / liên kết / sân chơi
    const heroActive = () => window.scrollY < window.innerHeight * 0.45 && !root.classList.contains('menu-open');
    const free = (t) => t instanceof Element && !t.closest('a, button, input, label, select, textarea, .nav, .menu, .lab');

    const follow = () => {
        raf = 0;
        if (!hovered) return;
        const p = orbit.beaconScreen(hovered);
        if (p) tip.style.translate = `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`;
        raf = requestAnimationFrame(follow);
    };
    const showTip = (id) => {
        const [n, text] = SECTION_LABEL[id];
        tipIdx.textContent = n;
        tipText.textContent = text;
        tip.classList.add('is-on');
        if (!raf) raf = requestAnimationFrame(follow);
    };
    const setHover = (id) => {
        if (id === hovered) return;
        hovered = id;
        orbit.setHover(id);
        if (id) showTip(id);
        else tip.classList.remove('is-on');
        document.body.classList.toggle('orbit-pointer', !!id || onCore);
        if (id) cursorLabel?.(null, 'link');
        else cursorLabel?.(onCore ? 'π ?' : null);
    };
    const setCore = (on) => {
        if (on === onCore) return;
        onCore = on;
        document.body.classList.toggle('orbit-pointer', on || !!hovered);
        if (!hovered) cursorLabel?.(on ? 'π ?' : null);
    };
    const goTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });

    window.addEventListener(
        'pointermove',
        (e) => {
            if (e.pointerType !== 'mouse') return; // cảm ứng: xử lý khi chạm
            if (!heroActive() || !free(e.target)) {
                setHover(null);
                setCore(false);
                return;
            }
            const hit = orbit.pick(e.clientX, e.clientY);
            setHover(hit && hit.type === 'beacon' ? hit.id : null);
            setCore(!!hit && hit.type === 'core');
        },
        { passive: true }
    );
    window.addEventListener('scroll', () => {
        if (!heroActive()) {
            setHover(null);
            setCore(false);
            if (piLayer?.childElementCount) piLayer.replaceChildren();
        }
    }, { passive: true });

    window.addEventListener('click', (e) => {
        if (!heroActive() || !free(e.target)) return;
        // Safari iOS: sự kiện click không có pointerType → dựa vào loại màn hình
        const touch = e.pointerType ? e.pointerType !== 'mouse' : !finePointer;
        const hit = orbit.pick(e.clientX, e.clientY, touch ? 36 : 26);
        if (!hit) return;
        if (hit.type === 'beacon') {
            haptic(12);
            if (touch) {
                // chạm: hiện tên khu vực trong chốc lát rồi bay tới
                orbit.setHover(hit.id);
                showTip(hit.id);
                hovered = hit.id;
                window.clearTimeout(tapTimer);
                tapTimer = window.setTimeout(() => {
                    setHover(null);
                    goTo(hit.id);
                }, 420);
            } else {
                setHover(null);
                goTo(hit.id);
            }
        } else {
            haptic(24);
            orbit.pulse();
            piBurst(hit.x, hit.y);
        }
    });
}

/* ---------------------------------------------------------------------
   9c. Sân chơi Toán: y = x³ − 3x + m
   --------------------------------------------------------------------- */
function initLab() {
    const svg = $('#labSvg');
    if (!svg) return;
    const W = 640, H = 440, X0 = -3, X1 = 3, Y0 = -6.5, Y1 = 6.5;
    const sx = (x) => ((x - X0) / (X1 - X0)) * W;
    const sy = (y) => H - ((y - Y0) / (Y1 - Y0)) * H;
    const f = (x, m) => x * x * x - 3 * x + m;
    const df = (x) => 3 * x * x - 3;
    // số kiểu Việt Nam: dấu phẩy thập phân, dấu trừ thật
    const fmt = (v, d = 1) => {
        let r = Number(v.toFixed(d));
        if (Object.is(r, -0)) r = 0;
        return r.toFixed(d).replace('.', ',').replace('-', '−');
    };
    const sub = (t) => `y<sub>${t}</sub>`;

    // Lưới toạ độ
    let g = '';
    for (let x = -3; x <= 3; x++) g += `<line x1="${sx(x)}" x2="${sx(x)}" y1="0" y2="${H}"${x === 0 ? ' class="axis"' : ''}/>`;
    for (let y = -6; y <= 6; y += 2) g += `<line x1="0" x2="${W}" y1="${sy(y)}" y2="${sy(y)}"${y === 0 ? ' class="axis"' : ''}/>`;
    for (let x = -2; x <= 2; x++) if (x) g += `<text x="${sx(x)}" y="${sy(0) + 17}" text-anchor="middle">${String(x).replace('-', '−')}</text>`;
    for (let y = -6; y <= 6; y += 2) if (y) g += `<text x="${sx(0) - 8}" y="${sy(y) + 4}" text-anchor="end">${String(y).replace('-', '−')}</text>`;
    g += `<text x="${W - 12}" y="${sy(0) - 9}" text-anchor="end">x</text><text x="${sx(0) + 10}" y="16">y</text><text x="${sx(0) - 8}" y="${sy(0) + 17}" text-anchor="end">O</text>`;
    $('#labGrid').innerHTML = g;

    // 3 điểm nghiệm dựng sẵn, bật/tắt theo m
    const rootsG = $('#labRoots');
    rootsG.innerHTML = [0, 1, 2]
        .map(() => `<g class="lab__root"><circle class="halo" r="10"/><circle r="4.5"/><text dy="-1.3em"></text></g>`)
        .join('');
    const rootEls = $$('.lab__root', rootsG);

    const el = {
        range: $('#labM'),
        out: $('#labMOut'),
        term: $('#labMTerm'),
        curve: $('#labCurve'),
        glow: $('#labGlow'),
        max: $('#labExtMax'),
        min: $('#labExtMin'),
        lvMax: $('#labLevelMax'),
        lvMin: $('#labLevelMin'),
        maxTxt: $('#labMax'),
        minTxt: $('#labMin'),
        count: $('#labCount'),
        countWrap: $('.lab__count'),
        why: $('#labWhy'),
        plot: $('.lab__plot'),
        tangent: $('#labTangent'),
        dot: $('#labDot'),
        guide: $('#labGuide'),
        trace: $('#labTrace'),
        play: $('#labPlay'),
        playText: $('#labPlayText'),
        reset: $('#labReset')
    };

    // Nghiệm của x³ − 3x + m = 0 (công thức lượng giác khi |m| ≤ 2, Cardano khi |m| > 2)
    const solve = (m) => {
        if (Math.abs(m) <= 2) {
            const t = Math.acos(Math.max(-1, Math.min(1, -m / 2))) / 3;
            const r = [0, 1, 2].map((k) => 2 * Math.cos(t - (2 * Math.PI * k) / 3)).sort((a, b) => a - b);
            const uniq = [];
            r.forEach((v) => {
                const same = uniq.find((u) => Math.abs(u.x - v) < 1e-6);
                if (same) same.double = true;
                else uniq.push({ x: v, double: false });
            });
            return uniq;
        }
        const s = Math.sqrt((m * m) / 4 - 1);
        return [{ x: Math.cbrt(-m / 2 + s) + Math.cbrt(-m / 2 - s), double: false }];
    };

    let m = 0, lastCount = 3, traceX = null;

    const draw = () => {
        // đường cong
        let d = '';
        for (let i = 0; i <= 240; i++) {
            const x = X0 + ((X1 - X0) * i) / 240;
            const y = Math.max(Y0 - 4, Math.min(Y1 + 4, f(x, m)));
            d += `${i ? 'L' : 'M'}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`;
        }
        el.curve.setAttribute('d', d);
        el.glow.setAttribute('d', d);

        // cực trị + đường mức
        const yMax = m + 2, yMin = m - 2;
        el.max.setAttribute('transform', `translate(${sx(-1)} ${sy(yMax)})`);
        el.min.setAttribute('transform', `translate(${sx(1)} ${sy(yMin)})`);
        [[el.lvMax, yMax], [el.lvMin, yMin]].forEach(([ln, y]) => {
            ln.setAttribute('x1', 0);
            ln.setAttribute('x2', W);
            ln.setAttribute('y1', sy(y));
            ln.setAttribute('y2', sy(y));
        });
        el.maxTxt.textContent = `(−1; ${fmt(yMax)})`;
        el.minTxt.textContent = `(1; ${fmt(yMin)})`;

        // nghiệm trên trục hoành
        const roots = solve(m);
        rootEls.forEach((g, i) => {
            const r = roots[i];
            g.style.display = r ? '' : 'none';
            if (!r) return;
            g.setAttribute('transform', `translate(${sx(r.x)} ${sy(0)})`);
            g.classList.toggle('is-double', r.double);
            g.querySelector('text').textContent = fmt(r.x, 2);
        });

        // thanh trượt + công thức
        el.out.textContent = fmt(m);
        el.range.setAttribute('aria-valuetext', `m bằng ${fmt(m)}`);
        el.range.style.setProperty('--fill', `${((m + 4) / 8) * 100}%`);
        el.term.textContent = m === 0 ? '' : m > 0 ? `+ ${fmt(m)}` : `− ${fmt(-m)}`;

        // kết luận số nghiệm
        const a = Math.abs(m);
        let count, why;
        if (a < 2 - 1e-9) {
            count = 3;
            why = `${sub('CĐ')} = ${fmt(yMax)} &gt; 0 và ${sub('CT')} = ${fmt(yMin)} &lt; 0: hai cực trị nằm hai phía trục hoành nên đồ thị cắt Ox tại 3 điểm.`;
        } else if (a <= 2 + 1e-9) {
            count = 2;
            why = m > 0
                ? `${sub('CT')} = 0: đồ thị tiếp xúc Ox tại cực tiểu — nghiệm kép x = 1 và nghiệm x = −2.`
                : `${sub('CĐ')} = 0: đồ thị tiếp xúc Ox tại cực đại — nghiệm kép x = −1 và nghiệm x = 2.`;
        } else {
            count = 1;
            why = `Hai cực trị cùng nằm ${m > 0 ? 'phía trên' : 'phía dưới'} trục hoành (${sub('CĐ')} · ${sub('CT')} = ${fmt(yMax * yMin)} &gt; 0) nên đồ thị chỉ cắt Ox tại 1 điểm.`;
        }
        el.count.textContent = count;
        el.why.innerHTML = why;
        if (count !== lastCount) {
            el.countWrap.classList.remove('is-bump');
            void el.countWrap.offsetWidth;
            el.countWrap.classList.add('is-bump');
            lastCount = count;
        }

        syncDecor();
        if (traceX !== null) trace(traceX);
        labM = m;
        labListeners.forEach((fn) => fn(m));
    };

    // Đồ thị trang trí trong cảnh 3D phía trên cũng đổi theo m
    const decorCurve = $('#curve');
    const decorPts = $$('.graph__pt');
    const decorNotes = [$('.graph__note--max'), $('.graph__note--min')];
    const syncDecor = () => {
        if (!decorCurve) return;
        let d = '';
        for (let i = 0; i <= 42; i++) {
            const x = -2.1 + i * 0.1;
            d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${(-f(x, m)).toFixed(3)}`;
        }
        decorCurve.setAttribute('d', d);
        if (decorPts[0]) decorPts[0].setAttribute('cy', -(m + 2));
        if (decorPts[1]) decorPts[1].setAttribute('cy', -(m - 2));
        if (decorNotes[0]) decorNotes[0].textContent = `cực đại (−1; ${fmt(m + 2)})`;
        if (decorNotes[1]) decorNotes[1].textContent = `cực tiểu (1; ${fmt(m - 2)})`;
    };

    // Tiếp tuyến theo con trỏ / ngón tay
    const trace = (x) => {
        traceX = x;
        const y = f(x, m), k = df(x);
        const yA = y + k * (X0 - x), yB = y + k * (X1 - x);
        el.tangent.setAttribute('d', `M${sx(X0)} ${sy(yA).toFixed(1)}L${sx(X1)} ${sy(yB).toFixed(1)}`);
        el.dot.setAttribute('cx', sx(x).toFixed(1));
        el.dot.setAttribute('cy', sy(y).toFixed(1));
        el.guide.setAttribute('x1', sx(x).toFixed(1));
        el.guide.setAttribute('x2', sx(x).toFixed(1));
        el.guide.setAttribute('y1', sy(0).toFixed(1));
        el.guide.setAttribute('y2', sy(y).toFixed(1));
        const trend = Math.abs(k) < 0.06 ? 'tiếp tuyến nằm ngang — điểm cực trị' : k > 0 ? 'hàm số đồng biến' : 'hàm số nghịch biến';
        el.trace.innerHTML = `x = <b>${fmt(x, 2)}</b> · y = <b>${fmt(y, 2)}</b> · y′ = <b>${fmt(k, 2)}</b> → ${trend}`;
    };
    const fromPointer = (e) => {
        const r = svg.getBoundingClientRect();
        let x = X0 + ((e.clientX - r.left) / r.width) * (X1 - X0);
        // hút nhẹ vào x = ±1 để dễ thấy tiếp tuyến nằm ngang
        if (Math.abs(Math.abs(x) - 1) < 0.05) x = Math.sign(x);
        return Math.max(X0, Math.min(X1, x));
    };
    svg.addEventListener('pointermove', (e) => {
        el.plot.classList.add('is-tracing');
        trace(fromPointer(e));
    });
    svg.addEventListener('pointerdown', (e) => {
        el.plot.classList.add('is-tracing');
        trace(fromPointer(e));
    });
    svg.addEventListener('pointerleave', (e) => {
        // cảm ứng: nhấc ngón tay cũng phát pointerleave → giữ tiếp tuyến tới lần chạm sau
        if (e.pointerType !== 'mouse') return;
        el.plot.classList.remove('is-tracing');
        traceX = null;
        el.trace.textContent = 'Rê chuột hoặc chạm lên đồ thị để xem tiếp tuyến';
    });

    // Thanh trượt, tự chạy, đặt lại
    let playing = false, playRaf = 0, t0 = 0, visible = true;
    const setM = (v) => {
        m = Math.round(v * 10) / 10;
        if (Object.is(m, -0)) m = 0;
        el.range.value = String(m);
        draw();
    };
    const stopPlay = () => {
        playing = false;
        cancelAnimationFrame(playRaf);
        el.play.setAttribute('aria-pressed', 'false');
        el.playText.textContent = 'Tự chạy';
    };
    const loop = (now) => {
        if (!playing) return;
        if (visible) {
            const v = 3.6 * Math.sin((now - t0) / 1000 * 0.7);
            if (Math.round(v * 10) / 10 !== m) setM(v);
        }
        playRaf = requestAnimationFrame(loop);
    };
    el.play.addEventListener('click', () => {
        if (playing) return stopPlay();
        playing = true;
        el.play.setAttribute('aria-pressed', 'true');
        el.playText.textContent = 'Tạm dừng';
        // bắt đầu từ đúng giá trị m hiện tại để không bị giật
        t0 = performance.now() - (Math.asin(Math.max(-1, Math.min(1, m / 3.6))) / 0.7) * 1000;
        playRaf = requestAnimationFrame(loop);
    });
    el.range.addEventListener('input', () => {
        stopPlay();
        setM(parseFloat(el.range.value));
    });
    el.reset.addEventListener('click', () => {
        stopPlay();
        setM(0);
    });
    if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => entries.forEach((e) => (visible = e.isIntersecting))).observe($('#lab'));
    }

    draw();
}

/* ---------------------------------------------------------------------
   9d. Toán học 3D: mặt cong trong sân chơi + năm khối đa diện đều
       (math3d.js chỉ được nạp khi người xem cuộn gần tới)
   --------------------------------------------------------------------- */
function initSolidsUI() {
    const tabs = $('#solidsTabs');
    if (!tabs) return null;
    tabs.innerHTML = solids
        .map((s, i) => `<button type="button" role="tab" id="solidTab${i}" aria-selected="${i === 2}" tabindex="${i === 2 ? 0 : -1}" data-i="${i}">${esc(s.name)}</button>`)
        .join('');
    const el = {
        name: $('#solidName'),
        desc: $('#solidDesc'),
        V: $('#solidV'),
        E: $('#solidE'),
        F: $('#solidF'),
        euler: $('#solidEuler'),
        dual: $('#solidDual'),
        panel: $('#solidsInfo')
    };
    const shown = { V: 6, E: 12, F: 8 };
    let raf = 0;
    // số chạy từ giá trị cũ tới giá trị mới
    const countTo = (target) => {
        cancelAnimationFrame(raf);
        const from = { ...shown };
        const start = performance.now();
        const dur = reduceMotion ? 1 : 650;
        const step = (now) => {
            const t = Math.min(1, (now - start) / dur);
            const e = 1 - Math.pow(1 - t, 3);
            ['V', 'E', 'F'].forEach((k) => {
                shown[k] = Math.round(from[k] + (target[k] - from[k]) * e);
                el[k].textContent = shown[k];
            });
            if (t < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
    };
    let current = 2;
    let view = null;
    const show = (i, fromView = false) => {
        current = i;
        const s = solids[i];
        $$('button', tabs).forEach((b, j) => {
            b.setAttribute('aria-selected', String(j === i));
            b.tabIndex = j === i ? 0 : -1;
        });
        // hàng nút cuộn ngang trên điện thoại: kéo nút đang chọn vào giữa (không cuộn cả trang)
        const tb = $(`#solidTab${i}`);
        if (tb && tabs.scrollWidth > tabs.clientWidth) {
            tabs.scrollTo({ left: tb.offsetLeft - (tabs.clientWidth - tb.offsetWidth) / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
        el.panel.setAttribute('aria-labelledby', `solidTab${i}`);
        el.name.textContent = s.name;
        el.desc.textContent = `${s.F} mặt là ${s.face} · mỗi đỉnh chung ${s.k} mặt`;
        el.euler.innerHTML = `${s.V} − ${s.E} + ${s.F} = <b>${s.V - s.E + s.F}</b>`;
        el.dual.textContent = `Khối đối ngẫu: ${s.dual}`;
        countTo(s);
        if (view && !fromView) view.select(i);
        if (show.ready) haptic(10);
    };
    tabs.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-i]');
        if (b) show(Number(b.dataset.i));
    });
    tabs.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const i = (current + d + solids.length) % solids.length;
        show(i);
        $(`#solidTab${i}`)?.focus();
    });
    show(2);
    show.ready = true;
    return {
        attach(v) {
            view = v;
            v.select(current);
        },
        onViewSelect: (i) => show(i, true)
    };
}

function initMath3D() {
    const lab = $('#lab');
    const solidsBox = $('#solids');
    const solidsUI = initSolidsUI();
    if (!lab && !solidsBox) return;
    if (!webglAvailable()) {
        // biết ngay từ đầu: gỡ chỗ giữ cho nút 2D/3D (lúc này trang chưa cuộn, không gây nhảy)
        solidsBox?.classList.add('no-3d');
        $('.lab__views')?.setAttribute('hidden', '');
        return;
    }
    const small = window.innerWidth < 700;
    const lowPower = !finePointer || small || (navigator.hardwareConcurrency || 8) <= 4;
    let loaded = false;

    const load = async () => {
        let mod;
        try {
            mod = await import('./math3d.js');
        } catch (err) {
            console.warn('Không nạp được cảnh Toán 3D.', err);
            solidsBox?.classList.add('no-3d');
            return;
        }
        const views = [];

        // Mặt cong trong sân chơi Toán
        const surfCanvas = $('#surfaceCanvas');
        const stage = $('#labStage');
        if (surfCanvas && stage) {
            try {
                const surface = mod.createSurfaceView(surfCanvas, { theme: currentTheme(), reducedMotion: reduceMotion, lowPower });
                views.push(surface);
                surface.setM(labM);
                labListeners.push((m) => surface.setM(m));
                const tablist = $('.lab__views');
                const legend = $('#labLegend');
                const readout = $('#labTrace');
                let visible = false;
                const setView = (v) => {
                    stage.dataset.view = v;
                    $$('button', tablist).forEach((b) => {
                        const on = b.dataset.view === v;
                        b.setAttribute('aria-selected', String(on));
                        b.tabIndex = on ? 0 : -1;
                    });
                    legend.classList.toggle('is-off', v !== '3d');
                    readout.classList.toggle('is-off', v === '3d');
                    $('#lab3d').setAttribute('aria-hidden', String(v !== '3d'));
                    surface.setActive(visible && v === '3d');
                };
                tablist.removeAttribute('data-pending');
                tablist.addEventListener('click', (e) => {
                    const b = e.target.closest('button[data-view]');
                    if (b) setView(b.dataset.view);
                });
                tablist.addEventListener('keydown', (e) => {
                    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                    e.preventDefault();
                    const next = stage.dataset.view === '3d' ? '2d' : '3d';
                    setView(next);
                    $(`#tab${next}`)?.focus();
                });
                new IntersectionObserver((entries) =>
                    entries.forEach((en) => {
                        visible = en.isIntersecting;
                        surface.setActive(visible && stage.dataset.view === '3d');
                    })
                ).observe(stage);
                setView('3d');
            } catch (err) {
                console.warn('Mặt cong 3D không chạy được, giữ đồ thị 2D.', err);
            }
        }

        // Năm khối đa diện đều
        const solidsCanvas = $('#solidsCanvas');
        if (solidsCanvas && solidsUI) {
            try {
                const sv = mod.createSolidsView(solidsCanvas, {
                    theme: currentTheme(),
                    reducedMotion: reduceMotion,
                    lowPower,
                    onSelect: (i) => solidsUI.onViewSelect(i)
                });
                views.push(sv);
                solidsUI.attach(sv);
                new IntersectionObserver((entries) => entries.forEach((en) => sv.setActive(en.isIntersecting))).observe(solidsCanvas);
            } catch (err) {
                console.warn('Khối đa diện 3D không chạy được.', err);
                solidsBox?.classList.add('no-3d');
            }
        }

        // Giao diện sáng / tối
        new MutationObserver(() => views.forEach((v) => v.setTheme(currentTheme()))).observe(root, {
            attributes: true,
            attributeFilter: ['data-theme']
        });
    };

    // Nạp sớm khi còn cách khoảng ~1 màn hình để lúc cuộn tới đã sẵn sàng
    const io = new IntersectionObserver(
        (entries) => {
            if (loaded || !entries.some((e) => e.isIntersecting)) return;
            loaded = true;
            io.disconnect();
            load();
        },
        { rootMargin: '900px 0px' }
    );
    [lab, solidsBox].forEach((el) => el && io.observe(el));
}

/* ---------------------------------------------------------------------
   9e. Vẽ mọi hình bằng vòng tròn (chuỗi Fourier) — fourier.js nạp khi cuộn gần tới
   --------------------------------------------------------------------- */
const FOURIER_STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50, 64, 80, 100, 128, 160, 200, 255];
const FOURIER_NAMES = { pi: 'Chữ π', nhn: 'Chữ ký NHN', heart: 'Trái tim', star: 'Ngôi sao', draw: 'Nét bạn vẽ' };

function initFourier() {
    const box = $('#fourier');
    const canvas = $('#fourierCanvas');
    if (!box || !canvas || !canvas.getContext) return;
    const stage = $('#fourierStage');
    const shapes = $('#fourierShapes');
    const range = $('#fourierN');
    const out = $('#fourierOut');
    const kEl = $('#fourierK');
    const fitEl = $('#fourierFit');
    const autoBtn = $('#fourierAuto');
    const hint = $('#fourierHint');
    range.max = String(FOURIER_STEPS.length - 1);
    if (reduceMotion) autoBtn.hidden = true;
    if (finePointer) hint.textContent = 'Giữ chuột vẽ một nét liền — thả ra là vòng tròn vẽ lại';

    let fx = null;
    let lastShape = 'pi';
    // chỉ ghi 100% khi dùng đủ mọi vòng tròn (khi đó hình vẽ lại đi qua đúng mọi điểm gốc)
    const pct = (v, K) => {
        let p = v * 100;
        if (K >= FOURIER_STEPS[FOURIER_STEPS.length - 1]) return '100%';
        p = Math.min(p, 99.9);
        return `${p.toFixed(1).replace('.', ',')}%`;
    };
    const press = (name) => $$('button[data-shape]', shapes).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shape === name)));
    const isDrawing = () => stage.classList.contains('is-drawing');
    const setDrawing = (on) => {
        stage.classList.toggle('is-drawing', on);
        hint.hidden = !on;
    };

    const onInfo = ({ K, fit, shape, step, auto, mode }) => {
        range.value = String(step);
        range.style.setProperty('--fill', `${(step / (FOURIER_STEPS.length - 1)) * 100}%`);
        range.setAttribute('aria-valuetext', `${K} vòng tròn`);
        out.textContent = String(K);
        kEl.textContent = String(K);
        fitEl.textContent = pct(fit, K);
        autoBtn.setAttribute('aria-pressed', String(auto));
        if (mode === 'play') {
            canvas.setAttribute('aria-label', `${FOURIER_NAMES[shape] || 'Hình'} được vẽ bằng ${K} vòng tròn quay nối đuôi nhau`);
            press(shape);
        }
    };
    range.style.setProperty('--fill', `${(15 / (FOURIER_STEPS.length - 1)) * 100}%`);

    const startDraw = () => {
        fx.startDraw();
        press('draw');
        setDrawing(true);
        haptic(8);
    };
    const cancelDraw = () => {
        if (!fx || !isDrawing()) return;
        fx.cancelDraw();
        setDrawing(false);
        press(lastShape);
    };

    shapes.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-shape]');
        if (!b || !fx) return;
        const name = b.dataset.shape;
        if (name === 'draw') {
            if (isDrawing()) cancelDraw();
            else startDraw();
            return;
        }
        setDrawing(false);
        lastShape = name;
        fx.setShape(name);
        haptic(10);
    });
    range.addEventListener('input', () => {
        if (!fx) return;
        cancelDraw();
        fx.setStep(Number(range.value));
    });
    autoBtn.addEventListener('click', () => {
        if (!fx) return;
        const on = autoBtn.getAttribute('aria-pressed') !== 'true';
        if (on) cancelDraw();
        fx.setAuto(on);
        haptic(8);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') cancelDraw();
    });

    const load = async () => {
        try {
            const mod = await import('./fourier.js');
            fx = mod.createFourier(canvas, {
                reducedMotion: reduceMotion,
                steps: FOURIER_STEPS,
                startStep: 15,
                onInfo,
                onDrawn: (ok) => {
                    if (ok) {
                        setDrawing(false);
                        lastShape = 'draw';
                        haptic(14);
                    } else toast('Nét hơi ngắn — vẽ dài hơn một chút nhé');
                }
            });
            new IntersectionObserver((en) => en.forEach((x) => fx.setActive(x.isIntersecting))).observe(stage);
            new MutationObserver(() => fx.setTheme()).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
        } catch (err) {
            console.warn('Không nạp được phần vẽ bằng vòng tròn.', err);
        }
    };
    const io = new IntersectionObserver(
        (entries) => {
            if (!entries.some((e) => e.isIntersecting)) return;
            io.disconnect();
            load();
        },
        { rootMargin: '700px 0px' }
    );
    io.observe(box);
}

/* ---------------------------------------------------------------------
   9b. Chữ giải mã (scramble), tiêu đề hiện từng dòng, màn chuyển cảnh
   --------------------------------------------------------------------- */
// ký tự có độ rộng gần nhau để dòng chữ không nhảy ngang khi giải mã
const GLYPHS = 'ABCDEHKNOPRSUVXZ0123456789';

function prepScramble() {
    $$('[data-scramble]').forEach((el) => {
        const text = el.textContent;
        el.dataset.final = text;
        // trình đọc màn hình luôn đọc chữ thật, phần nhảy ký tự chỉ để nhìn
        el.innerHTML = `<span class="sr-only">${esc(text)}</span><span class="scr" aria-hidden="true">${esc(text)}</span>`;
    });
}

function runScramble(el, duration = 900) {
    const out = el.querySelector('.scr');
    const final = el.dataset.final;
    if (!out || !final || reduceMotion || el.dataset.scrambled) return;
    el.dataset.scrambled = '1';
    const chars = Array.from(final);
    const start = performance.now();
    let lastSwap = 0;
    const frame = (now) => {
        const t = Math.min(1, (now - start) / duration);
        if (now - lastSwap > 45 || t === 1) {
            lastSwap = now;
            const solved = Math.floor(t * chars.length);
            out.textContent = chars
                .map((c, i) => (i < solved || /[\s·&—]/.test(c) ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0]))
                .join('');
        }
        if (t < 1) requestAnimationFrame(frame);
        else out.textContent = final;
    };
    requestAnimationFrame(frame);
}

function splitLines() {
    $$('.sec-title').forEach((el) => {
        el.innerHTML = el.innerHTML
            .split(/<br\s*\/?>/i)
            .map((part, i) => `<span class="line"><span class="line__inner" style="--l:${i}">${part.trim()}</span></span>`)
            .join('');
    });
    $$('.contact__title > span').forEach((span, i) => {
        span.className = 'line';
        span.innerHTML = `<span class="line__inner" style="--l:${i}">${span.innerHTML}</span>`;
    });
}

function initWipe() {
    if (reduceMotion) return;
    document.addEventListener('click', (e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const a = e.target.closest('a[href]');
        if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
        const url = new URL(a.href, location.href);
        if (url.origin !== location.origin || url.pathname === location.pathname) return; // neo trong trang: cuộn mượt như cũ
        if (/\.(mp4|webm|jpg|jpeg|png|pdf)$/i.test(url.pathname)) return;
        e.preventDefault();
        root.classList.add('is-leaving');
        window.setTimeout(() => (location.href = url.href), 650);
    });
    // Quay lại bằng nút Back: bỏ màn che
    window.addEventListener('pageshow', () => root.classList.remove('is-leaving'));
}

/* ---------------------------------------------------------------------
   10. Tiện ích nhỏ: chia sẻ, năm, SMIL, service worker
   --------------------------------------------------------------------- */
let toastTimer = 0;
function toast(msg, ms = 2400) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('is-show'), ms);
}

function initShare() {
    document.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-share]');
        if (!btn) return;
        e.preventDefault();
        const data = { title: document.title, text: site.shareText, url: site.url };
        if (navigator.share) {
            try {
                await navigator.share(data);
                return;
            } catch (err) {
                if (err && err.name === 'AbortError') return;
            }
        }
        try {
            await navigator.clipboard.writeText(site.url);
            toast('Đã sao chép liên kết trang');
        } catch (err) {
            toast(site.url);
        }
    });
}

function initMisc() {
    const y = $('#year');
    if (y) y.textContent = String(new Date().getFullYear());
    // Giảm chuyển động: dừng điểm chạy trên đồ thị
    if (reduceMotion) $$('svg.graph').forEach((svg) => svg.pauseAnimations?.());

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
        window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
}

/* ---------------------------------------------------------------------
   Khởi động
   --------------------------------------------------------------------- */
renderIcons();
renderSkills();
renderProjects();
renderContact();
initLab();
initMath3D();
initFourier();
initClockHud();
initNameFx();
// tạm dừng hoạt cảnh CSS của phần mở đầu khi không còn trên màn hình
if ('IntersectionObserver' in window && $('#top')) {
    new IntersectionObserver((en) => root.classList.toggle('hero-off', !en[0].isIntersecting)).observe($('#top'));
}
initMotion();
initTouchFocus();
initTouchPress();
initRipple();
initTouchGlow();
splitLines();
prepScramble();

initTheme();
initNav();
initMenu();
initReveal();
initTilt();
initMagnetic();
initCursor();
initShare();
initWipe();
initMisc();
const requestScroll = initScrollScene();

// Vào trang ngay với quỹ đạo SVG. Khi WebGL sẵn sàng, hai lớp chuyển mờ cho nhau.
root.classList.add('is-loaded');
if (!reduceMotion) {
    window.setTimeout(() => runScramble($('.hero__eyebrow [data-scramble]'), 750), 100);
    window.setTimeout(() => root.classList.add('intro-done'), 1450);
}
init3D(requestScroll);
