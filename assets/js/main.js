/* =====================================================================
   NGUYỄN HỮU NHÂN — PORTFOLIO · Tương tác giao diện
   ---------------------------------------------------------------------
   • Dựng nội dung Kỹ năng / Dự án / Liên hệ từ data.js
   • Giao diện sáng/tối, thanh điều hướng thông minh, menu điện thoại
   • Scroll reveal, parallax, thẻ nghiêng 3D, nút từ tính, con trỏ riêng
   • Nạp hệ vành đai vũ trụ (orbital.js) và nối nó với cuộn / con trỏ
   ===================================================================== */
import { site, skills, projects, contact } from './data.js';
import { icon } from './icons.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const root = document.documentElement;

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const esc = (v = '') => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const isExternal = (href) => /^https?:\/\//i.test(href);

let orbit = null;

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
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0a0a0b' : '#f3efe7');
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
        if (!menuOpen && y > 160 && y - lastY > 6) nav.classList.add('is-hidden');
        else if (lastY - y > 6 || y < 160) nav.classList.remove('is-hidden');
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
        const strength = parseFloat(el.dataset.magnetic) || 0.32;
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
    window.addEventListener('pointerdown', () => wrap.classList.add('is-down'));
    window.addEventListener('pointerup', () => wrap.classList.remove('is-down'));

    document.addEventListener('pointerover', (e) => {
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
        orbit?.setStage(stageFromScroll(window.scrollY));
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

/* Đặt tâm hệ quỹ đạo ngang hàng với tên ở Hero, và sau nút "Kết nối" ở cuối trang */
function updateFocus() {
    const name = $('#hero-title');
    const orb = $('#contactPrimary');
    if (!name || !orbit) return;
    const vh = window.innerHeight;
    const clamp = (v) => Math.max(-0.8, Math.min(0.8, v));
    const r = name.getBoundingClientRect();
    const heroY = 1 - ((r.top + window.scrollY + r.height / 2) / vh) * 2;
    let endY = 0;
    if (orb) {
        const o = orb.getBoundingClientRect();
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
        endY = 1 - ((o.top + window.scrollY + o.height / 2 - maxScroll) / vh) * 2;
    }
    orbit.setFocus(clamp(heroY), clamp(endY));
}

/* ---------------------------------------------------------------------
   9. Hệ vành đai vũ trụ 3D
   --------------------------------------------------------------------- */
function webglAvailable() {
    try {
        const c = document.createElement('canvas');
        return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) {
        return false;
    }
}

/* Màn chờ: con số chạy theo các mốc tải thật (phông chữ → thư viện 3D → khung hình đầu tiên),
   đủ 100 thì kéo rèm lên */
const loadUI = { count: $('#loaderCount'), bar: $('#loaderBar') };
let loadTarget = 0, loadValue = 0, loadRaf = 0, onLoadFull = null;

function setLoadProgress(p) {
    loadTarget = Math.max(loadTarget, Math.min(100, p));
    if (!loadRaf) loadRaf = requestAnimationFrame(stepLoader);
}

function stepLoader() {
    loadRaf = 0;
    if (loadValue < loadTarget) loadValue = Math.min(loadTarget, loadValue + (loadTarget - loadValue) * 0.12 + 0.4);
    if (loadUI.count) loadUI.count.textContent = String(Math.round(loadValue)).padStart(3, '0');
    if (loadUI.bar) loadUI.bar.style.transform = `scaleX(${(loadValue / 100).toFixed(3)})`;
    if (loadValue < loadTarget) loadRaf = requestAnimationFrame(stepLoader);
    else if (loadValue >= 100 && onLoadFull) {
        const done = onLoadFull;
        onLoadFull = null;
        window.setTimeout(done, 180);
    }
}

let loadedOnce = false;
function finishLoading() {
    if (loadedOnce) return;
    loadedOnce = true;
    const reveal = () => {
        root.classList.add('is-loaded');
        window.setTimeout(() => $('.hero__eyebrow [data-scramble]') && runScramble($('.hero__eyebrow [data-scramble]'), 1100), 250);
        window.setTimeout(() => $('#loader')?.remove(), 1500);
    };
    if (reduceMotion) return reveal();
    onLoadFull = reveal;
    setLoadProgress(100);
}

async function init3D(requestScroll) {
    const canvas = $('#cosmos');
    const failsafe = window.setTimeout(finishLoading, 4500);
    const fail = () => {
        root.classList.add('no-webgl');
        window.clearTimeout(failsafe);
        finishLoading();
    };
    if (!canvas || !webglAvailable()) return fail();

    try {
        const { createOrbital } = await import('./orbital.js');
        setLoadProgress(72);
        const hud = $('#hudAngle');
        let lastHud = 0;
        const small = Math.min(window.innerWidth, window.innerHeight) < 700;
        const lowPower = !finePointer || small || (navigator.hardwareConcurrency || 8) <= 4;

        orbit = createOrbital(canvas, {
            theme: currentTheme(),
            reducedMotion: reduceMotion,
            lowPower,
            onFrame: (deg) => {
                const now = performance.now();
                if (hud && now - lastHud > 120) {
                    hud.textContent = deg.toFixed(1).padStart(5, '0');
                    lastHud = now;
                }
            }
        });
        updateFocus();
        requestScroll();
        setLoadProgress(88);
        await orbit.ready;
        root.classList.add('has-3d');
        window.clearTimeout(failsafe);
        finishLoading();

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
   9b. Chữ giải mã (scramble), tiêu đề hiện từng dòng, màn chuyển cảnh
   --------------------------------------------------------------------- */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>+=#*';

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
function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('is-show'), 2400);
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
setLoadProgress(10);
if (document.fonts?.ready) document.fonts.ready.then(() => setLoadProgress(40));

renderIcons();
renderSkills();
renderProjects();
renderContact();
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

if (reduceMotion) finishLoading();
init3D(requestScroll);
