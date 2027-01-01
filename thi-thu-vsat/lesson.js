/* Video lessons shared by the public website and the teacher edition. */
(function () {
  'use strict';
  const slug = 'ham-hop-tham-so-m', title = 'Hàm hợp tham số m', duration = 1566;
  const publicSource = 'https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/videos/' + slug + '.mp4';
  const chapters = [
    [0, 'Phương pháp xét tính đơn điệu của hàm hợp'],
    [286, 'Ví dụ 1 · f(2x − m)'],
    [476, 'Ví dụ 2 · f(m − x²)'],
    [672, 'Ví dụ 3 · Đọc đồ thị f′(x)'],
    [832, 'Ví dụ 4 · Đặt t = sin x'],
    [1062, 'Ví dụ 5 · f(3 − x)'],
    [1442, 'Bài tập luyện tập'],
  ];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const stamp = value => {
    const s = Math.max(0, Math.floor(Number(value) || 0));
    return (s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0');
  };
  function posterFor(label, category = 'Toán V-SAT') {
    const words = String(label).split(/\s+/), lines = [''];
    for (const word of words) {
      const last = lines.length - 1;
      if (lines[last].length + word.length > 27 && lines[last] && lines.length < 3) lines.push(word);
      else lines[last] += (lines[last] ? ' ' : '') + word;
    }
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">' +
      '<defs><linearGradient id="b" x2="1" y2="1"><stop stop-color="#102f36"/><stop offset="1" stop-color="#08191f"/></linearGradient>' +
      '<pattern id="g" width="70" height="70" patternUnits="userSpaceOnUse"><path d="M70 0H0V70" fill="none" stroke="#91e8da" stroke-opacity=".055"/></pattern></defs>' +
      '<rect width="1600" height="900" fill="url(#b)"/><rect width="1600" height="900" fill="url(#g)"/>' +
      '<circle cx="1380" cy="70" r="390" fill="#53dfc0" opacity=".035"/>' +
      '<g font-family="Arial,sans-serif"><rect x="95" y="112" width="239" height="45" rx="22" fill="#94e1d2" fill-opacity=".1"/>' +
      '<text x="120" y="142" fill="#a7e9db" font-size="20" letter-spacing="3">VIDEO BÀI GIẢNG</text>' +
      lines.map((line, i) => '<text x="95" y="' + (308 + i * 103) + '" fill="#f1f9f8" font-weight="700" font-size="' + (line.length > 29 ? 60 : 76) + '">' + esc(line.length > 38 ? line.slice(0, 37) + '…' : line) + '</text>').join('') +
      '<path d="M100 682H650" stroke="#8cdaca" stroke-opacity=".2"/><text x="100" y="742" fill="#90b9bd" font-size="26">' + esc(String(category).slice(0, 48)) + '</text>' +
      '<text x="100" y="820" fill="#729a9e" font-size="19" letter-spacing="4">THITHỬ · HỌC MỖI NGÀY</text></g>' +
      '<g transform="translate(1040 273)"><rect x="-35" y="-35" width="440" height="410" rx="30" fill="#fff" fill-opacity=".018" stroke="#85cbbd" stroke-opacity=".13"/>' +
      '<path d="M5 245H370M170 325V18" stroke="#88b6b8" stroke-width="2" stroke-opacity=".6"/>' +
      '<path d="M10 288C80 288 97 65 164 65S255 379 360 48" fill="none" stroke="#87e1cb" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="164" cy="65" r="7" fill="#e5c487"/><path d="M164 78V244" stroke="#e5c487" stroke-dasharray="7 10" stroke-opacity=".6"/>' +
      '<text x="270" y="10" fill="#a7d9d0" font-family="Georgia,serif" font-size="30" font-style="italic">f′(x)</text></g></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function render({ main, icon = () => '', read = () => null, save = () => {}, authorized = () => true, source = publicSource, sourceIsOriginal = true, sourceLabel = 'Bản gốc', lesson = null, qualities = [], onBack = null }) {
    const itemTitle = lesson?.title || title, itemSlug = lesson?.id || lesson?.slug || slug;
    const category = lesson?.category || 'Hàm số và đạo hàm';
    let itemDuration = Number(lesson?.duration) || duration;
    const suppliedChapters = Array.isArray(lesson?.chapters) ? lesson.chapters.filter(row => Array.isArray(row) && Number.isFinite(row[0]) && row[0] >= 0 && row[0] < itemDuration && typeof row[1] === 'string').sort((a, b) => a[0] - b[0]) : [];
    const itemChapters = suppliedChapters.length ? (suppliedChapters[0][0] > 0 ? [[0, 'Mở đầu'], ...suppliedChapters] : suppliedChapters) : (lesson && itemSlug !== slug ? [[0, 'Nội dung bài giảng']] : chapters);
    qualities = qualities.filter(item => item && typeof item.src === 'string' && item.src !== source);
    const description = lesson?.description || (lesson ? 'Bài giảng do quản trị viên đăng. Chọn phát để bắt đầu học.' : 'Từ công thức đạo hàm đến bài toán tham số. Cùng nắm chắc phương pháp và luyện tập qua từng ví dụ.');
    const key = 'lesson.' + itemSlug, stored = read(key, {}) || {};
    const resumeAt = Number.isFinite(stored.time) && stored.time >= 5 && stored.time < itemDuration - 5 ? stored.time : 0;
    const rates = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2], rate = rates.includes(stored.rate) ? stored.rate : 1;
    main.innerHTML = [
      '<section class="lesson-page" aria-labelledby="lesson-title">',
      typeof onBack === 'function' ? '<button type="button" class="lesson-back" data-lesson-back>' + icon('ArrowLeft', 16) + ' Thư viện bài giảng</button>' : '',
      '<div class="lesson-layout"><div class="lesson-content"><div class="lesson-player-card">',
      '<div class="lesson-cinema-top"><span><i></i> PHÒNG HỌC VIDEO</span><span class="lesson-resolution">' + (sourceIsOriginal ? (Number(lesson?.height) > 0 ? esc(lesson.height) + 'p · Bản gốc' : 'Chất lượng gốc') : esc(sourceLabel) + ' · Tương thích') + '</span></div>',
      '<div class="lesson-screen"><video class="lesson-video" controls playsinline preload="metadata" aria-label="Bài giảng ' + esc(itemTitle) + '"></video>',
      '<div class="lesson-error" role="alert" hidden><span>' + icon('WifiOff', 28) + '</span><strong>Chưa tải được video</strong><p>Kiểm tra kết nối Internet rồi thử lại.</p><button type="button" class="outline" data-lesson-retry>' + icon('RotateCw', 15) + ' Tải lại video</button></div></div>',
      '<div class="lesson-player-tools"><div class="lesson-skip"><button type="button" data-lesson-skip="-10" aria-label="Lùi 10 giây" title="Lùi 10 giây (←)">' + icon('RotateCcw', 16) + '<span>10s</span></button><button type="button" data-lesson-skip="10" aria-label="Tiến 10 giây" title="Tiến 10 giây (→)"><span>10s</span>' + icon('RotateCw', 16) + '</button></div>',
      '<div class="lesson-settings"><label class="lesson-quality"><span>Chất lượng</span><select aria-label="Độ phân giải video"><option value="0">' + esc(sourceLabel) + '</option>' + qualities.map((item, i) => '<option value="' + (i + 1) + '">' + esc(item.label) + '</option>').join('') + '</select></label>',
      '<label class="lesson-speed"><span>Tốc độ</span><select aria-label="Tốc độ phát video">' + rates.map(v => '<option value="' + v + '"' + (v === rate ? ' selected' : '') + '>' + v + '×</option>').join('') + '</select></label></div>',
      '<div class="lesson-view-tools"><button type="button" data-lesson-pip aria-label="Xem trong cửa sổ nhỏ" title="Cửa sổ nhỏ (P)" hidden>' + icon('PictureInPicture2', 18) + '</button><button type="button" data-lesson-theater aria-label="Bật chế độ rạp" aria-pressed="false" title="Chế độ rạp">' + icon('RectangleHorizontal', 18) + '</button><button type="button" data-lesson-fullscreen aria-label="Toàn màn hình" title="Toàn màn hình (F)">' + icon('Maximize', 18) + '</button></div></div>',
      '<div class="lesson-player-status"><p class="lesson-playing" aria-live="polite">Sẵn sàng học bài</p><span data-lesson-clock>0:00 / ' + stamp(itemDuration) + '</span></div>',
      '<div class="lesson-resume"' + (resumeAt ? '' : ' hidden') + '><span>' + icon('History', 16) + ' Tiếp tục từ <strong>' + stamp(resumeAt) + '</strong></span><button type="button" data-lesson-resume>' + icon('Play', 14) + ' Xem tiếp</button></div></div>',
      '<header class="lesson-heading"><div class="lesson-eyebrow"><span class="lesson-category">' + esc(category) + '</span><span class="lesson-now">ĐANG XEM</span></div><h1 id="lesson-title">' + esc(itemTitle) + '</h1>',
      '<div class="lesson-meta"><span>' + icon('Clock3', 15) + '<span data-lesson-duration>' + stamp(itemDuration) + '</span></span><span>' + icon('ListVideo', 16) + itemChapters.length + ' phần học</span><span>' + icon('BookmarkCheck', 15) + 'Tự lưu vị trí xem</span></div>',
      '<p>' + esc(description) + '</p></header>',
      '<details class="lesson-shortcuts"><summary>' + icon('Keyboard', 17) + ' Phím tắt khi xem video' + icon('ChevronDown', 15) + '</summary><div><span><kbd>Space</kbd> / <kbd>K</kbd> Phát, tạm dừng</span><span><kbd>←</kbd> <kbd>→</kbd> Tua 10 giây</span><span><kbd>M</kbd> Tắt tiếng</span><span><kbd>F</kbd> Toàn màn hình</span></div></details></div>',
      '<aside class="lesson-chapters" aria-labelledby="lesson-chapters-title"><div class="lesson-chapters-heading"><div><p>LỘ TRÌNH BÀI HỌC</p><h2 id="lesson-chapters-title">Nội dung bài giảng</h2></div><span>' + itemChapters.length + '</span></div>',
      '<p class="lesson-chapters-hint">Chọn phần bạn muốn khám phá.</p><ol>',
      itemChapters.map(([time, name], i) => '<li><button type="button" data-lesson-chapter="' + i + '"' + (i === 0 ? ' aria-current="true"' : '') + '><span class="lesson-chapter-num">' + String(i + 1).padStart(2, '0') + '</span><span class="lesson-chapter-name">' + esc(name) + '<span class="lesson-chapter-time">' + stamp(time) + '</span></span>' + icon('Play', 13) + '</button></li>').join(''),
      '</ol><div class="lesson-progress"><div><span>Vị trí đang xem</span><strong data-lesson-percent>0%</strong></div><progress max="' + itemDuration + '" value="0" aria-label="Vị trí xem bài giảng"></progress><p>Cứ học theo nhịp của bạn.</p></div></aside></div></section>',
    ].join('');
    const page = main.querySelector('.lesson-page'), video = page.querySelector('video');
    const card = page.querySelector('.lesson-player-card'), status = page.querySelector('.lesson-playing'), error = page.querySelector('.lesson-error');
    const resume = page.querySelector('.lesson-resume'), speed = page.querySelector('.lesson-speed select'), quality = page.querySelector('.lesson-quality select');
    const progress = page.querySelector('progress'), percent = page.querySelector('[data-lesson-percent]'), clock = page.querySelector('[data-lesson-clock]');
    const chapterButtons = [...page.querySelectorAll('[data-lesson-chapter]')], pipButton = page.querySelector('[data-lesson-pip]');
    const events = new AbortController();
    const on = (target, event, handler) => target.addEventListener(event, handler, { signal: events.signal });
    let disposed = false, pendingSeek = null, activeChapter = -1, lastSaved = -10, started = false, changingQuality = false, playAfterChange = false;
    const sources = [source, ...qualities.map(item => item.src)];
    quality.value = String(Number.isInteger(stored.quality) && stored.quality >= 0 && stored.quality < sources.length ? stored.quality : 0);
    video.poster = posterFor(itemTitle, category);
    video.src = sources[Number(quality.value)];
    video.playbackRate = rate;
    pipButton.hidden = !(document.pictureInPictureEnabled && video.requestPictureInPicture);
    function persist() {
      if (disposed || changingQuality || !authorized()) return;
      save(key, {time: video.ended ? 0 : started ? video.currentTime : resumeAt, rate: video.playbackRate, quality: Number(quality.value), completed: video.ended || !!stored.completed});
      lastSaved = video.currentTime;
    }
    function update() {
      if (changingQuality || disposed) return;
      const time = video.currentTime || 0;
      const i = Math.max(0, itemChapters.findLastIndex(([start]) => time >= start));
      if (i !== activeChapter) {
        chapterButtons.forEach((button, index) => {
          if (index === i) button.setAttribute('aria-current', 'true');
          else button.removeAttribute('aria-current');
          button.classList.toggle('lesson-chapter-done', index < i);
        });
        activeChapter = i;
      }
      progress.value = time;
      percent.textContent = Math.min(100, Math.floor(time / itemDuration * 100)) + '%';
      clock.textContent = stamp(time) + ' / ' + stamp(itemDuration);
      if (!video.paused) status.textContent = 'Đang học · ' + itemChapters[i][1];
      if (Math.abs(time - lastSaved) >= 5 && time > 0) persist();
    }
    function play() {
      if (disposed || !authorized()) return;
      resume.hidden = true;
      const attempt = video.play();
      if (attempt) attempt.catch(() => {
        if (!disposed && !video.error) status.textContent = 'Nhấn nút phát trên video để bắt đầu.';
      });
    }
    function seek(time) {
      if (!authorized() || disposed) return;
      pendingSeek = Math.max(0, Math.min(itemDuration, time));
      if (video.readyState >= 1) { video.currentTime = pendingSeek; pendingSeek = null; }
      play();
    }
    function skip(seconds) {
      if (!authorized() || video.readyState < 1) return;
      video.currentTime = Math.max(0, Math.min(itemDuration, video.currentTime + seconds));
      status.textContent = (seconds > 0 ? 'Đã tiến ' : 'Đã lùi ') + Math.abs(seconds) + ' giây';
      update();
    }
    async function fullscreen() {
      try {
        if (document.fullscreenElement === card) await document.exitFullscreen();
        else if (card.requestFullscreen) await card.requestFullscreen();
        else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      } catch { status.textContent = 'Dùng nút toàn màn hình trên video để mở rộng.'; }
    }
    async function pictureInPicture() {
      if (pipButton.hidden || !authorized()) return;
      try {
        if (document.pictureInPictureElement === video) await document.exitPictureInPicture();
        else if (video.readyState >= 1) await video.requestPictureInPicture();
        else status.textContent = 'Phát video trước khi mở cửa sổ nhỏ.';
      } catch { status.textContent = 'Trình duyệt chưa mở được cửa sổ nhỏ.'; }
    }
    on(page, 'click', event => {
      const button = event.target.closest('button');
      if (!button || !page.contains(button) || !authorized()) return;
      if (button.hasAttribute('data-lesson-back')) { onBack?.(); return; }
      if (button.hasAttribute('data-lesson-skip')) skip(Number(button.dataset.lessonSkip));
      if (button.hasAttribute('data-lesson-chapter')) seek(itemChapters[Number(button.dataset.lessonChapter)][0]);
      if (button.hasAttribute('data-lesson-resume')) seek(resumeAt);
      if (button.hasAttribute('data-lesson-fullscreen')) fullscreen();
      if (button.hasAttribute('data-lesson-pip')) pictureInPicture();
      if (button.hasAttribute('data-lesson-theater')) {
        const wide = page.classList.toggle('lesson-theater');
        button.setAttribute('aria-pressed', String(wide));
        button.setAttribute('aria-label', wide ? 'Tắt chế độ rạp' : 'Bật chế độ rạp');
      }
      if (button.hasAttribute('data-lesson-retry')) {
        pendingSeek = video.currentTime || pendingSeek;
        error.hidden = true;
        status.textContent = 'Đang tải lại video…';
        video.load();
      }
    });
    on(video, 'loadedmetadata', () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        itemDuration = video.duration;
        progress.max = itemDuration;
        page.querySelector('[data-lesson-duration]').textContent = stamp(itemDuration);
      }
      if (pendingSeek !== null) { video.currentTime = Math.min(pendingSeek, itemDuration); pendingSeek = null; }
      changingQuality = false;
      video.playbackRate = Number(speed.value);
      if (quality.value === '0' && sourceIsOriginal && video.videoHeight) {
        quality.options[0].textContent = 'Gốc (' + video.videoHeight + 'p)';
        page.querySelector('.lesson-resolution').textContent = video.videoHeight + 'p · Bản gốc';
      } else page.querySelector('.lesson-resolution').textContent = quality.selectedOptions[0].textContent + (quality.value === '0' && !sourceIsOriginal ? ' · Tương thích' : '');
      if (playAfterChange) {playAfterChange = false; play();}
      update();
    });
    on(quality, 'change', () => {
      if (!authorized()) return;
      persist();
      if (!changingQuality) {pendingSeek = video.currentTime || 0; playAfterChange = !video.paused;}
      changingQuality = true;
      video.src = sources[Number(quality.value)];
      error.hidden = true;
      status.textContent = 'Đang đổi độ phân giải…';
      video.load();
    });
    on(document, 'keydown', event => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat || !page.isConnected || !authorized() ||
          event.target.closest('input,textarea,select,button,summary,[contenteditable="true"],dialog')) return;
      const key = event.key.toLowerCase();
      if (!['arrowleft', 'arrowright', ' ', 'k', 'm', 'f', 'p'].includes(key)) return;
      event.preventDefault();
      if (key === 'arrowleft' || key === 'arrowright') skip(key === 'arrowright' ? 10 : -10);
      else if (key === ' ' || key === 'k') video.paused ? play() : video.pause();
      else if (key === 'm') video.muted = !video.muted;
      else if (key === 'f') fullscreen();
      else if (key === 'p') pictureInPicture();
    });
    on(video, 'play', () => {
      if (!authorized()) { video.pause(); return; }
      started = true; resume.hidden = true; error.hidden = true; update();
    });
    on(video, 'timeupdate', update);
    on(video, 'seeked', update);
    on(video, 'waiting', () => { if (!video.paused) status.textContent = 'Đang tải video…'; });
    on(video, 'playing', update);
    on(video, 'pause', () => { persist(); if (!changingQuality) status.textContent = 'Đã tạm dừng · ' + stamp(video.currentTime); });
    on(video, 'ended', () => { persist(); status.textContent = 'Bạn đã hoàn thành bài giảng!'; });
    on(video, 'error', () => { error.hidden = false; status.textContent = 'Video chưa sẵn sàng'; });
    on(speed, 'change', () => { video.playbackRate = Number(speed.value); persist(); });
    on(video, 'ratechange', () => { speed.value = String(video.playbackRate); });
    on(window, 'pagehide', persist);
    on(document, 'visibilitychange', () => { if (document.hidden) persist(); });
    return function dispose() {
      if (disposed) return;
      persist(); disposed = true; events.abort();
      if (document.pictureInPictureElement === video) document.exitPictureInPicture().catch(() => {});
      if (document.fullscreenElement === card) document.exitFullscreen().catch(() => {});
      video.pause(); video.removeAttribute('src'); video.load();
    };
  }
  const qualities = [360, 480, 720].map(height => ({height, src: slug + '-' + height + '.mp4'}));
  window.ExamLesson = {slug, title, duration, chapters, qualities, render, posterFor};
})();
