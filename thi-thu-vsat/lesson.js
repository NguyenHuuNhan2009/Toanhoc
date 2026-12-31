/* Shared video lesson for the website and the teacher edition. */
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
  const posterSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">' +
    '<defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#0c343d"/><stop offset="1" stop-color="#081e2d"/></linearGradient>' +
    '<pattern id="grid" width="72" height="72" patternUnits="userSpaceOnUse"><path d="M72 0H0V72" fill="none" stroke="#9be7da" stroke-opacity=".06"/></pattern></defs>' +
    '<rect width="1600" height="900" fill="url(#bg)"/><rect width="1600" height="900" fill="url(#grid)"/>' +
    '<circle cx="1410" cy="120" r="300" fill="#11c5a5" opacity=".05"/>' +
    '<g font-family="Arial, sans-serif"><rect x="100" y="112" width="235" height="46" rx="23" fill="#8de3d3" fill-opacity=".12"/>' +
    '<text x="128" y="143" font-size="21" fill="#a0ecdf" letter-spacing="3">VIDEO BÀI GIẢNG</text>' +
    '<text x="100" y="310" font-size="86" font-weight="700" fill="#f0f9f8">Hàm hợp</text>' +
    '<text x="100" y="414" font-size="86" font-weight="700" fill="#f0f9f8">tham số <tspan fill="#ecc889" font-style="italic">m</tspan></text>' +
    '<text x="104" y="484" font-size="29" fill="#a4c7cb">Tính đơn điệu · Đạo hàm · Đồ thị</text>' +
    '<path d="M104 540H680" stroke="#527279" stroke-opacity=".5"/>' +
    '<text x="104" y="608" font-size="32" fill="#a4c7cb">y = f(u(x))</text>' +
    '<text x="104" y="664" font-size="32" fill="#ddede8">y′ = f′(u(x)) · u′(x)</text>' +
    '<text x="104" y="798" font-size="22" letter-spacing="3" fill="#8db2b9">TOÁN · ÔN TẬP V-SAT</text>' +
    '<text x="1390" y="798" font-size="25" text-anchor="end" fill="#b7d2d4">26 phút</text></g>' +
    '<g transform="translate(940 240)"><rect width="490" height="440" rx="28" fill="#fff" fill-opacity=".025" stroke="#78b9b5" stroke-opacity=".16"/>' +
    '<path d="M45 287H450M227 385V54" stroke="#7bb1b5" stroke-opacity=".55" stroke-width="2"/>' +
    '<path d="M440 281L450 287L440 293M221 64L227 54L233 64" fill="none" stroke="#7bb1b5" stroke-width="2"/>' +
    '<path d="M57 355C124 360 147 115 220 115S326 460 426 91" fill="none" stroke="#8de3d3" stroke-width="5" stroke-linecap="round"/>' +
    '<circle cx="220" cy="115" r="7" fill="#edc988"/><path d="M220 125V285" stroke="#edc988" stroke-dasharray="7 9" opacity=".6"/>' +
    '<g fill="#99bfc4" font-family="Georgia, serif" font-size="25" font-style="italic"><text x="450" y="321">x</text><text x="244" y="61">y</text><text x="202" y="318">O</text><text x="335" y="57" fill="#8de3d3">f′(x)</text></g></g></svg>';
  const poster = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(posterSvg);
  const stamp = value => {
    const s = Math.max(0, Math.floor(Number(value) || 0));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  function render({ main, icon = () => '', read = () => null, save = () => {}, authorized = () => true, source = publicSource, lesson = null, qualities = [] }) {
    const title = lesson ? lesson.title : window.ExamLesson.title;
    const duration = lesson ? lesson.duration : window.ExamLesson.duration;
    const slug = lesson ? lesson.id : window.ExamLesson.slug;
    const chapters = lesson ? [[0, 'Nội dung bài giảng']] : window.ExamLesson.chapters;
    const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const key = 'lesson.' + slug, stored = read(key, {}) || {};
    const resumeAt = Number.isFinite(stored.time) && stored.time >= 10 && stored.time < duration - 10 ? stored.time : 0;
    const rates = [0.75, 1, 1.25, 1.5, 1.75, 2], rate = rates.includes(stored.rate) ? stored.rate : 1;
    main.innerHTML = [
      '<section class="lesson-page" aria-labelledby="lesson-title">',
      '<header class="lesson-heading"><div class="lesson-eyebrow">' + icon('CirclePlay', 18) + ' Video bài giảng <span>Toán V-SAT</span></div>',
      '<h1 id="lesson-title">' + escape(title) + '</h1>',
      '<p>Nắm phương pháp xét tính đơn điệu của hàm hợp và vận dụng qua các ví dụ có tham số.</p>',
      '<div class="lesson-meta"><span>' + icon('Clock3', 16) + ' 26 phút 06 giây</span><span>' + icon('ListOrdered', 17) + ' 7 phần học</span><span>' + icon('BookOpen', 16) + ' Hàm số và đạo hàm</span></div></header>',
      '<div class="lesson-layout"><div class="lesson-content"><div class="lesson-player-card">',
      '<video class="lesson-video" controls playsinline preload="metadata" aria-label="Bài giảng ' + escape(title) + '"></video>',
      '<div class="lesson-error" role="alert" hidden><strong>Chưa tải được video</strong><p>Kiểm tra kết nối Internet rồi thử lại.</p><button type="button" class="outline" data-lesson-retry>Thử lại</button></div>',
      '<div class="lesson-player-tools"><div class="lesson-skip"><button type="button" class="outline" data-lesson-skip="-10" aria-label="Lùi 10 giây">↶ 10s</button><button type="button" class="outline" data-lesson-skip="10" aria-label="Tiến 10 giây">10s ↷</button></div><p class="lesson-playing" aria-live="polite">Sẵn sàng học bài</p>',
      '<label class="lesson-quality">Chất lượng <select aria-label="Độ phân giải video"><option value="0">Bản gốc</option>' + qualities.map((item,i)=>'<option value="'+(i+1)+'">'+escape(item.label)+'</option>').join('') + '</select></label>',
      '<label class="lesson-speed">Tốc độ <select aria-label="Tốc độ phát video">' + rates.map(v => '<option value="' + v + '"' + (v === rate ? ' selected' : '') + '>' + v + '×</option>').join('') + '</select></label></div>',
      '<div class="lesson-resume"' + (resumeAt ? '' : ' hidden') + '><span>Bạn đã xem đến <strong>' + stamp(resumeAt) + '</strong></span><button type="button" data-lesson-resume>' + icon('Play', 15) + ' Xem tiếp</button></div></div>',
      '<section class="lesson-overview" aria-labelledby="lesson-overview-title"><div class="lesson-overview-icon">' + icon('NotebookPen', 23) + '</div><div><h2 id="lesson-overview-title">Trong bài giảng này</h2>',
      '<p>Ôn công thức đạo hàm hàm hợp, lập điều kiện theo tham số m và sử dụng đồ thị f′(x) để xét tính đơn điệu.</p>',
      '<div class="lesson-topics"><span>Đạo hàm hàm hợp</span><span>Điều kiện tham số</span><span>Đọc đồ thị</span></div></div></section></div>',
      '<aside class="lesson-chapters" aria-labelledby="lesson-chapters-title"><div class="lesson-chapters-heading"><h2 id="lesson-chapters-title">Nội dung bài học</h2><span>7 phần</span></div>',
      '<p class="lesson-chapters-hint">Chọn một phần để chuyển đến đoạn cần xem.</p><ol>',
      chapters.map(([time, name], i) => '<li><button type="button" data-lesson-chapter="' + i + '"' + (i === 0 ? ' aria-current="true"' : '') + '><span class="lesson-chapter-num">' + String(i + 1).padStart(2, '0') + '</span><span class="lesson-chapter-name">' + name + '<span class="lesson-chapter-time">' + stamp(time) + '</span></span>' + icon('Play', 14) + '</button></li>').join(''),
      '</ol><div class="lesson-progress"><div><span>Tiến độ đã xem</span><strong data-lesson-percent>0%</strong></div><progress max="' + duration + '" value="0" aria-label="Tiến độ xem bài giảng"></progress></div></aside></div></section>',
    ].join('');
    const page = main.querySelector('.lesson-page'), video = page.querySelector('video');
    const status = page.querySelector('.lesson-playing'), error = page.querySelector('.lesson-error');
    const resume = page.querySelector('.lesson-resume'), speed = page.querySelector('.lesson-speed select'), quality = page.querySelector('.lesson-quality select');
    const progress = page.querySelector('progress'), percent = page.querySelector('[data-lesson-percent]');
    const chapterButtons = [...page.querySelectorAll('[data-lesson-chapter]')];
    const events = new AbortController();
    const on = (target, event, handler) => target.addEventListener(event, handler, { signal: events.signal });
    let disposed = false, pendingSeek = null, activeChapter = -1, lastSaved = -10, started = false, changingQuality = false, playAfterChange = false;
    const sources = [source, ...qualities.map(item=>item.src)];
    quality.value = String(Number.isInteger(stored.quality) && stored.quality >= 0 && stored.quality < sources.length ? stored.quality : 0);
    if (!lesson) video.poster = poster;
    if (lesson) {
      page.querySelector('.lesson-heading > p').textContent = lesson.description || 'Chọn phát để bắt đầu xem bài giảng.';
      page.querySelector('.lesson-meta').textContent = stamp(duration) + ' · Video bài giảng';
      page.querySelector('.lesson-overview h2').textContent = title;
      page.querySelector('.lesson-overview p').textContent = lesson.description || 'Bài giảng do quản trị viên đăng.';
      page.querySelector('.lesson-topics').remove();
      page.querySelector('.lesson-chapters-heading > span').textContent = '1 phần';
    }
    video.src = sources[Number(quality.value)];
    video.playbackRate = rate;
    function persist() {
      if (disposed || changingQuality || !authorized()) return;
      save(key, { time: video.ended ? 0 : started ? video.currentTime : resumeAt, rate: video.playbackRate, quality:Number(quality.value) });
      lastSaved = video.currentTime;
    }
    function update() {
      if (changingQuality) return;
      const time = video.currentTime || 0;
      const i = Math.max(0, chapters.findLastIndex(([start]) => time >= start));
      if (i !== activeChapter) {
        chapterButtons.forEach((button, index) => {
          if (index === i) button.setAttribute('aria-current', 'true');
          else button.removeAttribute('aria-current');
        });
        activeChapter = i;
      }
      progress.value = time;
      percent.textContent = Math.min(100, Math.floor(time / duration * 100)) + '%';
      if (!video.paused) status.textContent = 'Đang học · ' + chapters[i][1];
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
      if (!authorized()) return;
      pendingSeek = time;
      if (video.readyState >= 1) { video.currentTime = time; pendingSeek = null; }
      play();
    }
    function skip(seconds) {
      if (!authorized() || video.readyState < 1) return;
      const length = Number.isFinite(video.duration) ? video.duration : duration;
      video.currentTime = Math.max(0, Math.min(length, video.currentTime + seconds));
      status.textContent = (seconds > 0 ? 'Đã tiến ' : 'Đã lùi ') + Math.abs(seconds) + ' giây · ' + stamp(video.currentTime);
    }
    on(page, 'click', event => {
      const button = event.target.closest('button');
      if (!button || !page.contains(button)) return;
      if (button.hasAttribute('data-lesson-skip')) skip(Number(button.dataset.lessonSkip));
      if (button.hasAttribute('data-lesson-chapter')) seek(chapters[Number(button.dataset.lessonChapter)][0]);
      if (button.hasAttribute('data-lesson-resume')) seek(resumeAt);
      if (button.hasAttribute('data-lesson-retry')) {
        error.hidden = true;
        status.textContent = 'Đang tải lại video…';
        video.load();
      }
    });
    on(video, 'loadedmetadata', () => {
      if (pendingSeek !== null) { video.currentTime = pendingSeek; pendingSeek = null; }
      changingQuality = false;
      video.playbackRate = Number(speed.value);
      if (quality.value === '0' && video.videoHeight) quality.options[0].textContent = 'Gốc (' + video.videoHeight + 'p)';
      if (playAfterChange) {playAfterChange = false;play();}
      update();
    });
    on(quality, 'change', () => {
      if (!authorized()) return;
      persist();
      if (!changingQuality) {pendingSeek = video.currentTime || 0;playAfterChange = !video.paused;}
      changingQuality = true;
      video.src = sources[Number(quality.value)];
      error.hidden = true;
      status.textContent = 'Đang đổi độ phân giải…';
      video.load();
    });
    on(document, 'keydown', event => {
      if (!['ArrowLeft','ArrowRight'].includes(event.key) || event.ctrlKey || event.altKey || event.metaKey ||
          event.target.closest('input,textarea,select,button,[contenteditable="true"],dialog') || !page.isConnected) return;
      event.preventDefault();skip(event.key === 'ArrowRight' ? 10 : -10);
    });
    on(video, 'play', () => {
      if (!authorized()) { video.pause(); return; }
      started = true;
      resume.hidden = true;
      error.hidden = true;
      update();
    });
    on(video, 'timeupdate', update);
    on(video, 'seeked', update);
    on(video, 'waiting', () => { if (!video.paused) status.textContent = 'Đang tải video…'; });
    on(video, 'playing', update);
    on(video, 'pause', () => { persist(); if (!changingQuality) status.textContent = 'Đã tạm dừng · ' + stamp(video.currentTime); });
    on(video, 'ended', () => { persist(); status.textContent = 'Đã xem hết bài giảng'; });
    on(video, 'error', () => { error.hidden = false; status.textContent = 'Video chưa sẵn sàng'; });
    on(speed, 'change', () => { video.playbackRate = Number(speed.value); persist(); });
    on(video, 'ratechange', () => { speed.value = String(video.playbackRate); });
    on(window, 'pagehide', persist);
    on(document, 'visibilitychange', () => { if (document.hidden) persist(); });
    return function dispose() {
      if (disposed) return;
      persist();
      disposed = true;
      events.abort();
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }
  const qualities = [360,480,720].map(height=>({height,src:slug+'-'+height+'.mp4'}));
  window.ExamLesson = { slug, title, duration, chapters, qualities, render };
})();
