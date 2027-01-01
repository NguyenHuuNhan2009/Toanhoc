window.startExamApp = async function (account, papers, signOut) {
  'use strict';
  const E = window.ExamEngine,
    $ = (sel) => document.querySelector(sel);
  const main = $('#main'),
    dlg = $('#dialog'),
    nav = $('#nav');
  const requestedVideo = new URLSearchParams(location.search).get('video');
  const isVideoLink = (id) => !!window.ExamLesson && (id === window.ExamLesson.slug ||
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id || ''));
  let selectedVideo = isVideoLink(requestedVideo) ? requestedVideo : window.ExamLesson?.slug;
  const labels = { tf: 'Đúng / Sai', choice: 'Trắc nghiệm', match: 'Ghép cột', short: 'Trả lời ngắn' };
  const symbols = { tf: 'CircleCheck', choice: 'ListTodo', match: 'ArrowLeftRight', short: 'PenLine' };
  const types = Object.keys(labels),
    sample = E.normalizeExam(papers.SAMPLE_EXAM);
  // Keep the original sample link and its progress separate from the Lê Hoàng papers.
  const publicExams = new Map();
  for (const [code, raw] of [
    ['lh01', papers.VSAT_01], ['lh02', papers.VSAT_02], ['07', papers.VSAT_07],
    ['11', papers.VSAT_11],
    ['17', papers.VSAT_17], ['18', papers.VSAT_18], ['19', papers.VSAT_19],
    ['31', papers.VSAT_31], ['32', papers.VSAT_32],
  ]) {
    if (raw) publicExams.set(code, E.normalizeExam(raw));
  }
  publicExams.set('01', sample);
  const exams = [...publicExams.values()],
    prefix = account.admin ? 'thithu.2.' : 'thithu.2.student.' + account.id + '.';
  const S = window.ExamStudy;
  let ended = false,
    disposeLesson;
  function authorized() {
    if (ended || document.body.hasAttribute('data-locked')) return false;
    if (!account.expires || Date.now() < account.expires) return true;
    ended = true;
    signOut(true);
    return false;
  }
  const publicCode = (ex) => [...publicExams].find(([, item]) => item === ex)?.[0];
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const letter = (i) => String.fromCharCode(65 + i);
  const icon = (name, n = 19) =>
    `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85" aria-hidden="true">${window.icons[name] || ''}</svg>`;
  const btn = (action, text, cls = '', attrs = '') =>
    `<button type="button" class="${cls}" data-do="${action}" ${attrs}>${text}</button>`;
  const math = (text) =>
    (text || '')
      .split('$')
      .map((piece, i, arr) => {
        if (i % 2 === 0) return esc(piece).replaceAll('\n', '<br>');
        if (i === arr.length - 1 || !window.katex) return '$' + esc(piece);
        return katex.renderToString(piece, {
          throwOnError: false,
          trust: false,
          strict: 'ignore',
          maxSize: 12,
          maxExpand: 800,
        });
      })
      .join('');
  const formatTime = (s) =>
    [Math.floor(s / 3600), Math.floor((s % 3600) / 60), Math.floor(s % 60)]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
  const timeOf = (t) => new Date(t).toLocaleString('vi-VN', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' });
  const scoreText = (s) => s.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
  const newId = () => 'exam-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  let toastTimeout;
  function notify(text, error = false) {
    const el = $('#toast');
    el.innerHTML = icon(error ? 'CircleAlert' : 'CircleCheckBig') + esc(text);
    el.className = error ? 'show alert' : 'show';
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => (el.className = ''), 3700);
  }
  const memory = new Map();
  let storageWarning = false;
  function read(name, fallback = null) {
    if (memory.has(name)) return memory.get(name);
    let value = fallback;
    try {
      value = JSON.parse(localStorage.getItem(prefix + name)) ?? fallback;
    } catch {
      /* File mode can limit local storage. */
    }
    memory.set(name, value);
    return value;
  }
  function save(name, value) {
    memory.set(name, value);
    try {
      localStorage.setItem(prefix + name, JSON.stringify(value));
    } catch {
      if (!storageWarning) {
        storageWarning = true;
        notify('Bộ nhớ trình duyệt không khả dụng. Bài này chỉ được lưu trong thẻ đang mở.', true);
      }
    }
  }
  // Completed attempts are encrypted with keys belonging to this learner's login.
  const localResults = account.admin ? null : account.results;
  const historySlot = localResults ? 'history.secure.' + localResults.localId : 'history';
  let historyWrite = null, historyDamaged = false;
  async function restoreHistory() {
    if (!localResults) return read('history', []);
    const cached = read(historySlot), legacy = read('history', []);
    try {
      const prior = cached ? await localResults.unlock(cached) : [];
      if (!Array.isArray(prior)) throw Error();
      if (!Array.isArray(legacy) || !legacy.length) return prior;
      const combined = [...prior, ...legacy.filter(old => !prior.some(r => r.idx === old.idx))]
        .sort((a, b) => b.finished - a.finished).slice(0, 100);
      try {
        const sealed = await localResults.lock(combined);
        localStorage.setItem(prefix + historySlot, JSON.stringify(sealed));
        if (localStorage.getItem(prefix + 'history') === JSON.stringify(legacy)) localStorage.removeItem(prefix + 'history');
      } catch { notify('Chưa lưu được lịch sử đã mã hóa trên máy này.', true); }
      return combined;
    } catch {
      historyDamaged = true;
      notify('Chưa đọc được lịch sử đã mã hóa. Bản cũ vẫn được giữ trên máy.', true);
      return Array.isArray(legacy) ? legacy : [];
    }
  }
  function saveHistory() {
    if (!localResults) { save('history', past); return; }
    if (historyDamaged) return;
    const saved = structuredClone(past);
    historyWrite = (historyWrite || Promise.resolve()).then(async () => save(historySlot, await localResults.lock(saved)))
      .catch(() => { if (document?.getElementById('toast')) notify('Chưa lưu được lịch sử đã mã hóa. Hãy giữ thẻ này mở.', true); });
  }
  let db;
  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(account.admin ? 'ThiThu.2' : 'ThiThu.2.student.' + account.id, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('exams', { keyPath: 'id' });
      req.onsuccess = () => {
        db = req.result;
        resolve();
      };
      req.onerror = () => reject(req.error);
    });
  }
  function storeExam(op, value) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('exams', op === 'getAll' ? 'readonly' : 'readwrite');
      const req = tx.objectStore('exams')[op](value);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  let exam = sample,
    session,
    view = 'room',
    past = await restoreHistory(),
    profile = account.admin ? read('profile', '') || account.name : account.name,
    record = null;
  let pdfDraft = null,
    draft = null,
    uploadVersion = 0,
    expanded = false;
  function setExpanded(next, useFs = true) {
    expanded = !!next;
    if (expanded) document.body.dataset.expanded = '1';
    else delete document.body.dataset.expanded;
    if (useFs) {
      const root = document.documentElement;
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (expanded && !fsEl) {
        const req = root.requestFullscreen || root.webkitRequestFullscreen;
        if (req) Promise.resolve(req.call(root)).catch(() => {});
      } else if (!expanded && fsEl) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) Promise.resolve(exit.call(document)).catch(() => {});
      }
    }
    syncExpandButtons();
  }
  function syncExpandButtons() {
    document.querySelectorAll('[data-do="toggle-expand"]').forEach((el) => {
      el.setAttribute('aria-pressed', String(expanded));
      el.title = expanded ? 'Thoát toàn màn hình (Esc)' : 'Mở toàn màn hình cho dễ làm';
      el.innerHTML = icon(expanded ? 'Minimize2' : 'Maximize2', 16) + (expanded ? 'Thu nhỏ' : 'Toàn màn hình');
    });
  }
  const onFsChange = () => {
    if (!(document.fullscreenElement || document.webkitFullscreenElement) && expanded) setExpanded(false, false);
  };
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);
  function expandButton() {
    return btn(
      'toggle-expand',
      icon(expanded ? 'Minimize2' : 'Maximize2', 16) + (expanded ? 'Thu nhỏ' : 'Toàn màn hình'),
      'expand-btn',
      `aria-pressed="${expanded}" title="${expanded ? 'Thoát toàn màn hình (Esc)' : 'Mở toàn màn hình cho dễ làm'}"`,
    );
  }
  const fresh = () => ({ index: 0, started: 0, answers: [], marks: [], finished: 0 });
  function choose(ex, updateLink = true) {
    exam = ex;
    session = read('session.' + ex.id) || fresh();
    if (!Number.isInteger(session.index) || !ex.questions[session.index] || !Array.isArray(session.marks) || !Array.isArray(session.answers)) session = fresh();
    save('selected', exam.id);
    record = null;
    if (updateLink) updateAddress(publicCode(ex));
  }
  function updateAddress(code, libraryView = false, adminView = false, videoView = false) {
    if (['http:', 'https:', 'file:'].includes(location.protocol)) {
      const url = new URL(location.href);
      if (view === 'grades' && account.admin) url.searchParams.set('diem', '1');
      else url.searchParams.delete('diem');
      if (videoView && window.ExamLesson) url.searchParams.set('video', selectedVideo);
      else url.searchParams.delete('video');
      if (adminView) url.searchParams.set('quantri', '1');
      else url.searchParams.delete('quantri');
      if (libraryView) url.searchParams.set('kho', '1');
      else url.searchParams.delete('kho');
      if (view==='notebook'&&!code&&!libraryView&&!adminView)url.searchParams.set('so','1');
      else url.searchParams.delete('so');
      if (code) url.searchParams.set('de', code);
      else url.searchParams.delete('de');
      try {
        history.replaceState(history.state, '', url);
      } catch {
        // Some browsers disallow updating URLs of local files.
      }
    }
  }
  const persist = () => {
    session.updated = Date.now();
    save('session.' + exam.id, session);
  };
  const isReview = () => view === 'review';
  const current = () => (isReview() ? record : session);
  const gradedReview = () => isReview() && !exam.ungraded;
  const remaining = () => S.due(exam, session, Date.now());
  const progressSummary = (attempt) => S.summary(exam, attempt);
  function missingLabel(q, answer) {
    if (!q.items) return 'Đáp án chưa hợp lệ';
    return `Còn ${E.missingParts(q, answer).length}/${q.items.length} ý chưa trả lời`;
  }
  const activeTypes = (ex) => types.filter((t) => ex.questions.some((q) => q.type === t));
  function modal(title, body, actions = '', cls = '') {
    dlg.className = cls;
    dlg.innerHTML = `<header class="dialog-heading"><h2 id="d-title">${title}</h2>${btn('close', icon('X', 22), 'close', 'aria-label="Đóng"')}</header><div class="dialog-body">${body}</div>${actions ? `<div class="dialog-actions">${actions}</div>` : ''}`;
    if (!dlg.open) dlg.showModal();
    dlg.querySelector('.dialog-body').scrollTop = 0;
  }
  function close() {
    returnPdf();
    if (dlg.open) dlg.close();
    admin?.clear();
    dlg.replaceChildren();
    uploadVersion++;
    draft = null;
    pdfDraft = null;
  }
  const cancel = btn('close', 'Quay lại', 'outline');
  function header() {
    const active = (s) =>
      view === s || (s==='library'&&view==='notebook') || (s === 'room' && ['review', 'result', 'practice'].includes(view)) ? 'active' : '';
    const avatar = profile
      ? esc(profile.trim().split(/\s+/).slice(-1)[0][0].toUpperCase())
      : icon('UserRound', 21);
    nav.innerHTML = `<button class="logo" data-do="room" aria-label="ThiThử – Phòng thi"><img src="assets/mark.svg" alt=""><span>Thi<b>Thử</b></span></button>
  <nav aria-label="Điều hướng chính">${[
    ['room', 'BookOpen', 'Phòng thi'],
    ['library', 'LibraryBig', 'Kho đề thi'],
    ...(window.ExamLesson ? [['video', 'CirclePlay', '<span class="nav-video-long">Video bài giảng</span><span class="nav-video-short">Video</span>']] : []),
    ['history', 'History', 'Lịch sử thi'],
  ]
    .map(([id, ic, l]) => btn(id, icon(ic) + l, active(id) + (id === 'video' ? ' nav-video' : ''), id === 'video' ? 'aria-label="Video bài giảng"' : ''))
    .join('')}</nav>
  <div class="nav-tools">${admin ? btn('admin', icon('ShieldCheck', 18) + 'Cấp mã', 'text admin-link', `aria-pressed="${view==='admin'}"`) : ''}${btn('upload', icon('CloudUpload', 20) + 'Tải đề lên', 'outline teal', 'aria-label="Tải đề lên"')}${btn('toggle-theme', icon(window.ThiThuTheme?.current() === 'dark' ? 'Sun' : 'Moon', 18), 'theme-toggle', `title="${window.ThiThuTheme?.current() === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}" aria-label="Đổi giao diện sáng tối"`)}<span class="divider"></span>${btn('profile', `<span class="avatar">${avatar}</span>${icon('ChevronDown', 16)}`, 'user', 'aria-label="Thông tin người làm bài"')}</div>`;
  }
  const keyLabel = (ex) => ex.keyNote ? 'Đáp án đã đối chiếu' : 'Đáp án tham khảo';
  function attribution() {
    if (!exam.source) return '';
    const more = exam.edits ? btn('exam-info', icon('Info', 15) + 'Xem hiệu đính', 'source-info') : '';
    return `<div class="exam-credit"><span>Nguồn đề <b>${esc(exam.source)}</b></span>${exam.ungraded ? '' : '<span>' + keyLabel(exam) + '</span>'}${more}</div>${exam.notice ? `<p class="exam-notice">${esc(exam.notice)}</p>` : ''}`;
  }
  function examInfo() {
    if (!exam.edits) return;
    modal(
      'Nguồn đề và hiệu đính',
      `<p class="lead">${esc(exam.title)} · ${esc(exam.source)}</p>
      <p>${esc(exam.keyNote || 'Bản gốc không kèm đáp án. ThiThử biên soạn lời giải và đáp án tham khảo để bạn tự luyện.')} Mỗi câu có ${scoreText(150 / exam.questions.length)} điểm, chia đều cho các ý trong câu.</p>
      <ul class="edit-list">${exam.edits.map((line) => '<li>' + esc(line) + '</li>').join('')}</ul>`,
      btn('close', 'Đã hiểu', 'primary'),
    );
  }
  function hero() {
    return `<div class="hero"><div><h1>${esc(exam.title)}</h1>${attribution()}<div class="meta"><span>${icon('Clock3')}${exam.duration} phút</span><i></i><span>${icon('FileText')}${exam.questions.length} câu hỏi</span><i></i><span>${icon(exam.ungraded ? 'FileText' : 'Target')}${exam.ungraded ? 'Chưa có đáp án' : '150 điểm'}</span><i class="last-div"></i>${btn('preview', icon('Eye', 18) + 'Xem toàn bộ đề', 'see')}</div></div><img src="assets/books.svg" alt="" class="hero-art"></div>`;
  }
  function tabs(i) {
    return `<div class="tabs" role="group" aria-label="Dạng câu hỏi">${activeTypes(exam)
      .map((t) => {
        const first = exam.questions.findIndex((q) => q.type === t),
          sel = t === exam.questions[i].type;
        return btn(
          'jump',
          icon(symbols[t], 19) + `<span>${labels[t]}</span>`,
          sel ? 'tab selected' : 'tab',
          `data-i="${first}" aria-pressed="${sel}"`,
        );
      })
      .join('')}</div>`;
  }
  function truth(q, a, mode) {
    const preview = mode === 'preview',
      review = mode === 'review';
    const rows = q.items
      .map((s, j) => {
        const cols = [true, false]
          .map((v) => {
            const checked = a?.[j] === v,
              correct = q.answer?.[j] === v;
            const cls = [
              checked ? 'chosen' : '',
              review && !exam.ungraded ? (correct ? 'good' : checked ? 'bad' : '') : '',
            ].join(' ');
            const aria = `Mệnh đề ${j < 26 ? letter(j).toLowerCase() : j + 1}, ${v ? 'Đúng' : 'Sai'}`;
            return `<td>${btn('tf', `<span>${checked ? icon('Check', 15) : review && correct ? icon('Check', 14) : ''}</span>`, 'radio ' + cls, `aria-label="${aria}" aria-pressed="${checked}" data-part="${j}" data-value="${v}" ${review ? 'disabled' : ''}`)}</td>`;
          })
          .join('');
        return `<tr data-row="${j}"><td><div class="statement"><b>${j < 26 ? letter(j).toLowerCase() : j + 1})</b><div>${math(s)}</div></div></td>${preview ? '' : cols}</tr>`;
      })
      .join('');
    return `<div class="tablebox"><table class="truth"><thead><tr><th>Mệnh đề</th>${preview ? '' : '<th>Đúng</th><th>Sai</th>'}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function choice(q, a, mode) {
    return `<div class="options">${q.options
      .map((s, j) => {
        const l = letter(j),
          checked = a === l;
        const cls =
          mode === 'review' && !exam.ungraded
            ? l === q.answer
              ? 'good'
              : checked
                ? 'bad'
                : ''
            : checked
              ? 'chosen'
              : '';
        return btn(
          'option',
          `<b>${l}</b><span>${math(s)}</span>`,
          'option ' + cls,
          `aria-pressed="${checked}" data-value="${l}" ${['room','practice'].includes(mode) ? '' : 'disabled'}`,
        );
      })
      .join('')}</div>`;
  }
  function matching(q, a, mode) {
    const preview = mode === 'preview',
      review = mode === 'review';
    const list = q.options.map((s, j) => `<div><b>${letter(j)}.</b><span>${math(s)}</span></div>`).join('');
    const rows = q.items
      .map((item, j) => {
        const value = a?.[j] ?? '',
          state = review && !exam.ungraded ? (value === q.answer[j] ? 'good' : 'bad') : value ? 'chosen' : '';
        const select = `<label class="select-wrap ${state}"><select aria-label="Chọn đáp án cho ý ${j + 1}" data-part="${j}" ${review ? 'disabled' : ''}><option value="">${review ? '—' : 'Chọn'}</option>${q.options.map((_, k) => `<option value="${letter(k)}" ${value === letter(k) ? 'selected' : ''}>${letter(k)}</option>`).join('')}</select>${icon('ChevronDown', 15)}</label>`;
        return `<div data-row="${j}"><b>${j + 1}.</b><span>${math(item)}</span>${preview ? '' : select}</div>`;
      })
      .join('');
    return `<div class="matching"><section><h4>Cột I ${preview ? '' : '<small>Đáp án</small>'}</h4>${rows}</section><section><h4>Cột II</h4>${list}</section></div>`;
  }
  function short(q, a, mode) {
    if (mode === 'preview')
      return '<div class="short-preview">Trả lời ........................................</div>';
    const review = mode === 'review';
    return `<div class="short"><label for="short">${review ? 'Câu trả lời của bạn' : 'Câu trả lời'}</label><input id="short" aria-describedby="number-hint" inputmode="text" maxlength="120" autocapitalize="off" spellcheck="false" placeholder="${review ? 'Chưa trả lời' : 'Nhập đáp án'}" value="${esc(a)}" autocomplete="off" ${review ? 'disabled' : ''}><small id="number-hint"></small></div>`;
  }
  function questionTable(rows) {
    if (!rows) return '';
    const [titles, ...values] = rows;
    const head = titles.map((v) => `<th scope="col">${math(v)}</th>`).join('');
    const body = values.map(([row, ...cells]) =>
      `<tr><th scope="row">${math(row)}</th>${cells.map((v) => `<td>${math(v)}</td>`).join('')}</tr>`,
    ).join('');
    return `<div class="table-scroll"><table class="question-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function problem(q, a, mode) {
    const context = q.context ? `<div class="context">${math(q.context)}</div>` : '';
    const data = questionTable(q.table);
    const figure = q.figure && papers.EXAM_FIGURES?.[q.figure];
    const alt = esc(q.imageAlt || 'Hình minh họa cho câu hỏi');
    const diagram = figure ? `<div class="exam-figure" role="img" aria-label="${alt}">${figure}</div>` : '';
    const image = q.image ? `<img alt="${alt}" src="${q.image}" class="question-img">` : '';
    const prompt = context + (context ? data : '') + `<div class="prompt">${math(q.prompt)}</div>` +
      (context ? '' : data) + diagram + image;
    const controls = { tf: truth, choice, match: matching, short }[q.type](q, a, mode);
    if (mode !== 'review' || exam.ungraded) return prompt + controls;
    const key = Array.isArray(q.answer)
      ? q.answer
          .map((v, j) =>
            q.type === 'tf' ? `${letter(j).toLowerCase()}) ${v ? 'Đúng' : 'Sai'}` : `${j + 1} – ${v}`,
          )
          .join('  •  ')
      : esc(q.answer);
    const result = E.grade(q, a);
    return (
      prompt +
      controls +
      `<div class="solution"><b>${icon('CircleCheckBig')}${exam.edits ? keyLabel(exam) : 'Đáp án đúng'}</b> <strong>${key}</strong>${result.possible > 1 ? `<small>Bạn đúng ${result.earned}/${result.possible} ý</small>` : ''}${q.explanation ? `<p><b>Lời giải</b>${math(q.explanation)}</p>` : ''}</div>`
    );
  }
  function question() {
    const s = current(),
      i = s.index,
      q = exam.questions[i],
      marked = s.marks.includes(i),
      review = isReview();
    const total = exam.questions.length;
    let mark = btn(
      'mark',
      icon('Flag', 17) + (marked ? 'Đã đánh dấu' : 'Đánh dấu'),
      'flag' + (marked ? ' on' : ''),
      `aria-pressed="${marked}"`,
    );
    if (review) {
      const state = E.progress(q, s.answers[i]);
      let status = 'Bỏ trống';
      if (state !== 'empty') {
        if (exam.ungraded) status = state === 'partial' ? 'Chưa làm hết' : 'Đã trả lời';
        else status = E.grade(q, s.answers[i]).correct ? 'Chính xác' : 'Chưa đúng';
      }
      mark = `<b class="result-status">${status}</b>`;
    }
    const previous = btn(
      'jump',
      icon('ChevronLeft', 18) + 'Câu trước',
      'outline',
      `data-i="${i - 1}" ${i === 0 ? 'disabled' : ''}`,
    );
    const next =
      i === total - 1
        ? review
          ? btn('result', 'Kết quả thi', 'primary')
          : btn('submit', 'Nộp bài ' + icon('Send', 17), 'primary')
        : btn('jump', 'Câu tiếp ' + icon('ChevronRight', 18), 'primary', `data-i="${i + 1}"`);
    const hint = !review && q.items ? '<span id="part-status" role="status" aria-atomic="true"></span>' : '';
    $('#question').innerHTML =
      tabs(i) +
      `<article><div class="q-top"><div class="question-title"><h2 aria-live="polite">Câu ${S.questionNumber(exam, i)}${exam.questions.at(-1).number ? '' : ` <span>/ ${total}</span>`}</h2>${hint}</div><div class="q-actions">${expandButton()}${mark}</div></div>${problem(q, s.answers[i], view)}</article><footer class="q-footer">${previous}<span id="save-state">${statusText()}</span>${btn('map', icon('LayoutGrid', 18), 'mobile-map', 'aria-label="Danh sách câu hỏi"')}${next}</footer>`;
    if (hint) updatePartStatus(q, s.answers[i]);
    if (q.type === 'short' && !review) shortFeedback();
  }
  function updatePartStatus(q, answer) {
    const hint = $('#part-status');
    if (!hint) return;
    const missing = new Set(E.missingParts(q, answer));
    const partial = missing.size > 0 && missing.size < q.items.length;
    hint.classList.toggle('incomplete', partial);
    hint.innerHTML = partial
      ? icon('CircleAlert', 16) + missingLabel(q, answer)
      : missing.size === 0
        ? icon('CircleCheck', 16) + `Đã đủ ${q.items.length} ý`
        : '';
    document.querySelectorAll('#question [data-row]').forEach((row) => {
      const absent = partial && missing.has(Number(row.dataset.row));
      row.classList.toggle('missing-part', absent);
      row.querySelectorAll('[data-part]').forEach((control) => {
        if (absent) control.setAttribute('aria-describedby', 'part-status');
        else control.removeAttribute('aria-describedby');
      });
    });
  }
  function statusText() {
    if (isReview()) return icon('Eye', 16) + 'Xem lại bài';
    if (!session.started) return icon('Clock3', 15) + 'Chọn đáp án để bắt đầu tính giờ';
    if (storageWarning) return icon('CircleAlert', 16) + 'Lưu tạm trong thẻ này';
    return icon('CloudCheck', 17) + 'Đã lưu trên máy';
  }
  function mapContent(summary = progressSummary(current())) {
    const s = current(),
      review = gradedReview();
    const all = exam.questions.length,
      done = review ? E.score(exam, s.answers).correct : summary.done.length;
    const rows = exam.questions
      .map((q, i) => {
        const marked = s.marks.includes(i),
          isHere = i === s.index;
        let status = summary.states[i];
        if (review && status !== 'empty') status = E.grade(q, s.answers[i]).correct ? 'done' : 'incorrect';
        const label = {
          empty: 'Chưa làm',
          partial: 'Chưa làm hết',
          done: review ? 'Đúng' : 'Đã làm',
          incorrect: 'Chưa đúng',
        }[status];
        const detail = status === 'partial' ? ', ' + missingLabel(q, s.answers[i]) : '';
        const description = `Câu ${S.questionNumber(exam, i)}, ${label}${detail}${marked ? ', đã đánh dấu' : ''}`;
        return btn(
          'jump',
          String(S.questionNumber(exam, i)),
          `number ${status} ${isHere ? 'at' : ''} ${marked ? 'marked' : ''}`,
          `data-i="${i}" aria-label="${description}" title="${description}" ${isHere ? 'aria-current="step"' : ''}`,
        );
      })
      .join('');
    const partial = summary.partial;
    const next = partial.find((i) => i > s.index) ?? partial[0];
    const shortcut =
      !review && partial.length
        ? btn(
            'jump',
            icon('CircleAlert', 17) +
              `<span>${partial.length} câu chưa làm hết</span>` +
              icon('ArrowRight', 16),
            'partial-shortcut',
            `data-i="${next}" data-resume aria-label="${partial.length} câu chưa làm hết. Đến câu ${S.questionNumber(exam, next)}"`,
          )
        : '';
    const flagged = !isReview() && s.marks.length
      ? btn('jump', icon('Flag', 16) + s.marks.length + ' câu đã đánh dấu' + icon('ArrowRight', 15), 'flag-shortcut', `data-i="${S.nextIndex([...s.marks].sort((a,b) => a-b), s.index)}"`) : '';
    return `<div class="map-title"><h3>${review ? 'Câu đúng' : 'Danh sách câu hỏi'}</h3><strong>${done}/${all}</strong></div>
    <div class="progress"><div style="width:${(done / all) * 100}%"></div></div><div class="numbers">${rows}</div>
    <div class="legend"><span><i class="done"></i>${review ? 'Đúng' : 'Đã làm'}</span><span><i class="empty"></i>${review ? 'Bỏ trống' : 'Chưa làm'}</span>${review ? '<span><i class="incorrect"></i>Chưa đúng</span>' : '<span><i class="marked"></i>Đánh dấu</span>'}</div>${shortcut}${flagged}`;
  }
  function clock() {
    return `<div class="timer"><span>${icon('Clock3', 20)}${session.started ? 'Thời gian còn lại' : 'Thời gian làm bài'}</span><strong class="time">${formatTime(remaining())}</strong></div>`;
  }
  function refreshAside() {
    const prior = $('#aside .numbers')?.scrollTop || 0;
    const review = isReview();
    const summary = progressSummary(current());
    const act = review
      ? btn('result', icon('ChartNoAxesCombined') + 'Xem kết quả', 'primary wide')
      : session.started
        ? btn('submit', icon('Send', 18) + 'Nộp bài', 'primary wide')
        : btn('start', icon('CirclePlay', 21) + 'Bắt đầu làm bài', 'primary wide');
    if ($('#save-state')) $('#save-state').innerHTML = statusText();
    $('#aside').innerHTML =
      (review && exam.ungraded
        ? '<div class="accent">Phiếu trả lời đã lưu</div>'
        : review
          ? `<div class="timer"><span>${icon('Trophy')}Điểm thi</span><strong>${scoreText(E.score(exam, record.answers).points)}/150</strong></div>`
          : clock()) + `<div class="map">${mapContent(summary)}${act}</div>`;
    const grid = $('#aside .numbers'),
      at = grid.querySelector('.at');
    if (grid.scrollHeight > grid.clientHeight) {
      grid.scrollTop = prior;
      const rect = at.getBoundingClientRect(),
        box = grid.getBoundingClientRect();
      if (rect.top < box.top || rect.bottom > box.bottom)
        grid.scrollTop += rect.top - box.top - (grid.clientHeight - rect.height) / 2;
    }
    $('#toolbar').innerHTML = review ? act : clock() + act;
    const n = gradedReview() ? 0 : summary.partial.length;
    const badge = n ? `<span class="partial-count" aria-hidden="true">${n > 99 ? '99+' : n}</span>` : '';
    $('#toolbar').insertAdjacentHTML(
      'afterbegin',
      btn(
        'map',
        icon('LayoutGrid', 18) + badge,
        'toolbar-map',
        `aria-label="Danh sách câu hỏi${n ? ', ' + n + ' câu chưa làm hết' : ''}"`,
      ),
    );
  }
  function room() {
    main.innerHTML =
      (isReview()&&record?.fromBook?`<div class="book-back">${btn('notebook',icon('ArrowLeft',16)+'Về sổ câu sai','text')}${btn('retry-from-book',icon('NotebookPen',16)+'Luyện câu này','outline')}</div>`:'') + hero() +
      `<div id="toolbar"></div><div class="workspace ${exam.pdf ? 'with-pdf' : ''}">${exam.pdf ? '<div id="pdf" class="panel"></div>' : ''}<div id="question" class="panel"></div><aside class="panel" id="aside"></aside></div>`;
    question();
    refreshAside();
    if (exam.pdf) PdfView.open($('#pdf'), exam.pdf);
  }
  function video() {
    const source = document.querySelector('script[src^="lesson.js"]')
      ? 'videos/ham-hop-tham-so-m.mp4'
      : undefined;
    disposeLesson = window.ExamLessonLibrary.mount({ main, icon, read, save, authorized, source, account,
      initialId: selectedVideo, onSelect: (id) => {
        selectedVideo = isVideoLink(id) ? id : window.ExamLesson.slug;
        updateAddress(null, false, false, true);
      } });
  }
  function navigate(page) {
    if (page === 'video' && (!window.ExamLesson || view === 'video')) return;
    close();
    window.PdfView?.close();
    disposeLesson?.();
    disposeLesson = null;
    if (view === 'grades') gradebook?.stop();
    if (view !== page && !storageWarning) {
      clearTimeout(toastTimeout);
      $('#toast').className='';
      $('#toast').textContent='';
    }
    view = page;
    if (!['room', 'review', 'practice'].includes(view) && expanded) setExpanded(false);
    if ((view === 'admin' && !admin) || (view === 'grades' && !gradebook)) view = 'library';
    if (view === 'video') updateAddress(null, false, false, true);
    else if (view === 'admin' || view === 'grades') updateAddress(null, false, true);
    else if (view === 'library') updateAddress(null, true);
    else if (view === 'notebook') updateAddress(null);
    else updateAddress(publicCode(exam));
    header();
    document.title =
      (view === 'library'
        ? 'Kho đề thi'
        : view === 'history'
          ? 'Lịch sử thi'
          : view === 'result'
            ? 'Kết quả thi'
            : exam.title) + ' | ThiThử';
    if (view === 'notebook') document.title = 'Sổ câu sai | ThiThử';
    if (view === 'admin') document.title = 'Cấp mã học sinh | ThiThử';
    if (view === 'grades') document.title = 'Điểm học sinh | ThiThử';
    if (view === 'practice') document.title = 'Luyện tập · ' + exam.title + ' | ThiThử';
    if (view === 'video') document.title = window.ExamLesson.title + ' | Video bài giảng | ThiThử';
    ({ room, library, video, history: historyPage, review: room, result, notebook: notebook.render, admin: admin?.render, grades: gradebook?.render, practice: practice.render })[view]();
    window.scrollTo(0, 0);
  }
  function start(implicit = false) {
    if (session.started) return;
    session.started = Date.now();
    session.attempt = newId();
    persist();
    refreshAside();
    notify(
      implicit ? 'Đã lưu câu trả lời và bắt đầu tính giờ.' : 'Đã bắt đầu tính giờ. Chúc bạn làm bài tốt!',
    );
  }
  function jump(i, resume = false) {
    if (!exam.questions[i]) return;
    close();
    current().index = i;
    if (!isReview()) persist();
    question();
    refreshAside();
    if ($('#question').getBoundingClientRect().top < 0 && (resume || !exam.pdf || window.innerWidth <= 820))
      $('#question').scrollIntoView({ block: 'start' });
    if (resume && !isReview()) {
      const first = $('#question .missing-part [data-part], #question #short');
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: 'nearest' });
    }
  }
  function answer(value, part) {
    if (view !== 'room') return;
    if (session.started && !remaining()) {
      finish(true);
      return;
    }
    start(true);
    paintAnswer(session,value,part);
    persist();
    refreshAside();
  }
  function paintAnswer(attempt,value,part) {
    const i = attempt.index;
    if (part !== undefined) {
      const row = (attempt.answers[i] ??= []);
      row[part] = exam.questions[i].type === 'tf' && row[part] === value ? null : value;
    } else attempt.answers[i] = value;
    const q = exam.questions[i];
    if (q.items) updatePartStatus(q, attempt.answers[i]);
    if (q.type === 'short') {
      shortFeedback(q);
      return;
    }
    if (q.type === 'match') {
      document
        .querySelectorAll('.matching select')
        .forEach((el) => el.parentNode.classList.toggle('chosen', !!el.value));
      return;
    }
    document.querySelectorAll('#question [data-value]').forEach((el) => {
      const checked =
        q.type === 'choice'
          ? value === el.dataset.value
          : attempt.answers[i][el.dataset.part] === (el.dataset.value === 'true');
      el.classList.toggle('chosen', checked);
      el.setAttribute('aria-pressed', checked);
      if (q.type === 'tf') el.firstElementChild.innerHTML = checked ? icon('Check', 15) : '';
    });
  }
  function shortFeedback(q = exam.questions[session.index]) {
    const invalid = E.progress(q, $('#short').value) === 'partial';
    $('#short').setAttribute('aria-invalid', invalid);
    const hint = q.format === 'expression'
      ? 'Dùng x, dấu ^ cho lũy thừa và dấu / cho phép chia. Đặt tử và mẫu trong ngoặc, ví dụ (2x+1)/(x+3)^2.'
      : q.format === 'interval'
        ? 'Nhập bất phương trình hoặc khoảng nghiệm, ví dụ x>3 hoặc (3;+∞). Có thể gõ oo thay cho ∞.'
        : 'Nhập số hoặc phân số, ví dụ −2,5 hoặc 3/4. Có thể dùng dấu chấm thay dấu phẩy.';
    $('#number-hint').textContent = (invalid ? 'Đáp án chưa hợp lệ. ' : '') + hint;
  }
  const onlineScores=typeof fetch==='function' && ['https://nguyenhuunhan2009.github.io','http://127.0.0.1:49842'].includes(location.origin);
  const scoreExams=[...publicExams.values()];
  const gradebook=account.admin ? window.createGradebook({account,service:window.ExamScores.createOwner(account,scoreExams,E),
    exams:scoreExams,btn,icon,esc,scoreText,timeOf,formatTime}) : null;
  const sender=onlineScores && !account.admin ? window.ExamScores.createSender({account,prefix,getPast:()=>past,
    allowed:id=>scoreExams.some(ex=>ex.id===id), visible:()=>!ended && !document.body.hasAttribute('data-locked'),
    persistHistory:saveHistory,onChange:idx=>{
      const item=past.find(r=>r.idx===idx);
      if (!item || ended || !document?.body) return;
      for (const el of document.querySelectorAll('[data-delivery]')) if (el.dataset.delivery===idx) el.outerHTML=delivery(item);
    }}) : null;
  function delivery(row) {
    if (account.admin || !row.score || !row.delivery) return '';
    const state=sender?.state(row)||row.delivery;
    const labels={sent:'Đã gửi bài cho quản trị viên.',sending:'Đang gửi bài cho quản trị viên…',
      pending:'Đang chờ gửi. Trang sẽ tự thử lại khi có mạng.',waiting:'Đang chờ quản trị viên đồng bộ mã. Trang sẽ tự gửi lại.',
      conflict:'Đã có bản nộp khác của lượt này. Hãy báo quản trị viên.',local:'Bài này chỉ lưu trên trình duyệt này.'};
    const retry=sender && ['pending','waiting'].includes(state);
    return `<div class="score-delivery ${state==='sent'?'':'wait'}" data-delivery="${esc(row.idx)}" role="status">${icon(state==='sent'?'CloudCheck':'Clock3',16)}${labels[state] || labels.local}${retry?btn('score-retry','Gửi lại','text'):''}</div>`;
  }
  function askSubmit() {
    const { done, partial, empty } = progressSummary(session);
    const checkPartial = partial.length
      ? `<section class="check-partial">
      <h3>${icon('CircleAlert', 18)}Kiểm tra câu chưa làm hết</h3>
      <div>${partial
        .map((i) => {
          const q = exam.questions[i];
          const detail = q.items
            ? `thiếu ${E.missingParts(q, session.answers[i]).length} ý`
            : 'cần sửa đáp án';
          return btn('jump', `Câu ${S.questionNumber(exam, i)} · ${detail}`, 'partial-link', `data-i="${i}" data-resume`);
        })
        .join('')}</div></section>`
      : '';
    const checkEmpty = empty.length
      ? btn(
          'jump',
          icon('ArrowRight', 16) + `Đến câu ${S.questionNumber(exam, empty[0])} chưa làm`,
          'text',
          `data-i="${empty[0]}"`,
        )
      : '';
    modal(
      'Xác nhận nộp bài',
      `<p class="lead">${esc(exam.title)}</p><div class="counts">${[
        [done.length, 'Đã làm đủ'],
        [partial.length, 'Chưa làm hết'],
        [empty.length, 'Chưa làm'],
      ]
        .map(([num, lab]) => `<div><b>${num}</b>${lab}</div>`)
        .join(
          '',
        )}</div>${checkPartial}${checkEmpty}<p>${session.marks.length ? 'Bạn đã đánh dấu ' + session.marks.length + ' câu. ' : ''}${exam.ungraded ? 'Bài làm sẽ được lưu để chấm khi có đáp án.' : 'Sau khi nộp, bạn có thể xem điểm và đáp án.'}</p>${!account.admin && publicCode(exam) ? '<p class="score-disclosure">'+(sender?'Phiếu trả lời sẽ được mã hóa và gửi riêng cho quản trị viên để chấm điểm.':'Bài này chỉ lưu trên thiết bị. Để gửi điểm, hãy mở trang thi trực tuyến và dùng mã ngắn.')+'</p>':''}`,
      btn('close', 'Làm tiếp', 'outline') + btn('send', icon('Send', 17) + 'Nộp bài', 'primary'),
    );
  }
  function archive(ex, attempt, auto) {
    const finished = auto ? attempt.started + ex.duration * 60000 : Date.now();
    const saved = {
      ...attempt,
      finished,
      examId: ex.id,
      title: ex.title,
      idx: attempt.attempt || newId(),
      auto,
      index: 0,
      name: account.admin ? profile : '',
      total: ex.questions.length,
      score: E.score(ex, attempt.answers),
    };
    if (!account.admin && saved.score && publicCode(ex)) saved.delivery = sender ? 'pending' : 'local';
    past = [saved, ...past.filter((row) => row.idx !== saved.idx)]
      .sort((a, b) => b.finished - a.finished)
      .slice(0, 100);
    saveHistory();
    sender?.enqueue(saved);
    save('session.' + ex.id, fresh());
    return saved;
  }
  function finish(auto = false) {
    if (!session.started || session.finished) return;
    record = archive(exam, session, auto);
    session = fresh();
    navigate('result');
    if (auto) notify('Hết giờ. Bài làm đã được nộp tự động.');
  }
  function result() {
    if (!record) {
      navigate('room');
      return;
    }
    if (!record.score) {
      noKeyResult();
      return;
    }
    const s = record.score;
    const groups = S.groups(exam,record);
    const repeat = groups.missed.length ? btn('practice-result', icon('RotateCcw',16)+'Luyện lại '+groups.missed.length+' câu sai hoặc bỏ trống','text','data-group="missed"') : '';
    const flags = groups.flagged.length ? btn('practice-result',icon('Flag',16)+'Luyện '+groups.flagged.length+' câu đã đánh dấu','text','data-group="flagged"') : '';
    const elapsed = formatTime(Math.max(0, Math.floor((record.finished - record.started) / 1000)));
    main.innerHTML = `<section class="panel results"><div class="summary"><div class="ring" style="--angle:${(s.points / 150) * 360}deg"><div><strong>${scoreText(s.points)}</strong><span>/ 150 điểm</span></div></div><div><div class="accent">${icon('CircleCheckBig', 18)} ${record.auto ? 'Đã tự nộp khi hết giờ' : 'Đã nộp bài'}</div><h1>${esc(record.title)}</h1><p>${!account.admin || record.name ? esc(account.admin ? record.name : account.name) + ' · ' : ''}${timeOf(record.finished)} · Thời gian làm bài ${elapsed}</p>${delivery(record)}</div></div>
    <div class="counts"><div><b>${s.correct}</b>Đúng cả câu</div><div><b>${s.wrong}</b>Chưa đúng hết</div><div><b>${s.empty}</b>Bỏ trống</div></div>
    <div class="breakdown"><h2>Kết quả theo dạng câu hỏi</h2>${activeTypes(exam)
      .map((t) => {
        const rows = exam.questions.map((q, i) => ({ q, i })).filter((x) => x.q.type === t);
        const grades = rows.map((x) => E.grade(x.q, record.answers[x.i]));
        const parts = grades.reduce((n, g) => n + g.earned, 0),
          all = grades.reduce((n, g) => n + g.possible, 0);
        return btn(
          'review',
          `${icon(symbols[t], 18)}<span>${labels[t]}</span><span class="result-meter"><i style="width:${(100 * parts) / all}%"></i></span><b>${parts}/${all} ${['tf', 'match'].includes(t) ? 'ý' : 'câu'}</b>${icon('ChevronRight', 16)}`,
          'break-row',
          `data-i="${rows[0].i}"`,
        );
      })
      .join('')}</div>
    <div class="result-practice">${repeat}${flags}${btn('practice-result',icon('NotebookPen',16)+'Luyện theo dạng','text','data-group="all"')}${notebook.shortcut()}</div>
    ${attribution()}
    <p class="note">Điểm luyện tập trên thang 150. Mỗi câu có trọng số như nhau. Phần Đúng / Sai và Ghép cột được tính theo tỉ lệ số ý đúng.</p>
    <div class="row-buttons">${btn('retry', icon('RotateCcw', 17) + 'Làm lại', 'outline')}${btn('review', icon('BookOpenCheck', 18) + 'Xem đáp án và lời giải', 'primary')}</div></section>`;
  }
  const catalog = window.createExamCatalog({exams,delivery,getPast:()=>past,read,save,btn,esc,icon,publicCode,sample,scoreText,timeOf,formatTime,bookShortcut:()=>notebook.shortcut()});
  const {library,historyPage} = catalog;
  const admin = account.admin ? window.createExamAdmin({account,gradebook,btn,icon,esc,modal,close,notify,timeOf, destinations:[...publicExams].map(([code,ex])=>({code,title:ex.title}))}) : null;
  const practice = window.createExamPractice({read,save,btn,icon,esc,labels,symbols,modal,close,notify,expandButton,
    open: (paper) => {choose(paper); navigate('practice');},problem,paintAnswer,shortFeedback,updatePartStatus,
    recordCorrect:(...args)=>notebook.recordCorrect(...args)});
  const notebook=window.createExamNotebook({exams,getPast:()=>past,read,save,btn,esc,icon,labels,symbols,timeOf,practice,
    review:(paper,item,index)=>{choose(paper);record={...item,index,fromBook:true};navigate('review');}});
  function preview() {
    const body = exam.pdf
      ? '<div id="preview-pdf"></div>'
      : exam.questions
          .map(
            (q, i) =>
              `<section class="preview-q"><h3>${btn('jump', 'Câu ' + S.questionNumber(exam, i) + icon('ArrowUpRight', 16), 'text', `data-i="${i}"`)}<small>${labels[q.type]}</small></h3>${problem(q, undefined, 'preview')}</section>`,
          )
          .join('');
    modal(
      'Xem toàn bộ đề',
      body,
      btn('close', 'Đóng', 'outline') +
        (!session.started && !isReview()
          ? btn('start', icon('CirclePlay', 18) + 'Bắt đầu làm bài', 'primary')
          : ''),
      'preview-modal',
    );
    if (exam.pdf) {
      const pdf = $('#pdf');
      $('#preview-pdf').append(pdf);
    }
  }
  function downloadTemplate(kind) {
    const link = document.createElement('a');
    const txt = kind === 'json' ? JSON.stringify(E.parseFileText(E.template), null, 2) : E.template;
    const url = URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' }));
    link.href = url;
    link.download = 'De-mau.' + kind;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  function upload() {
    uploadVersion++;
    draft = null;
    pdfDraft = null;
    modal(
      'Tải đề thi lên',
      `<label class="dropzone"><input id="file" type="file" accept=".txt,.json,.pdf,.docx"><span class="feature-icon">${icon('CloudUpload', 26)}</span><b>Chọn tệp đề thi</b><span>PDF, DOCX, TXT hoặc JSON</span></label><div id="import-status" role="status"></div>
 <div class="help"><b>Đề PDF</b><p>Giữ nguyên hình vẽ và công thức. Tạo phiếu trả lời và bổ sung đáp án trước hoặc sau khi làm bài.</p><b>Đề Word, TXT hoặc JSON</b><p>Dùng bố cục trong tệp mẫu, gồm nội dung từng câu và đáp án. Với Word, nhập công thức dạng văn bản như trong mẫu TXT.</p><div class="row-buttons">${btn('txt', icon('Download', 16) + 'Mẫu TXT', 'text')}${btn('json', icon('Download', 16) + 'Mẫu JSON', 'text')}</div></div><p class="note">Tệp chỉ được xử lý và lưu trong trình duyệt này.</p>`,
      '',
      'upload-modal',
    );
    dlg.querySelector('.dropzone span:last-child').textContent = 'PDF tối đa 100 MiB · DOCX, TXT, JSON tối đa 20 MiB · tối đa 500 câu';
    const zone = dlg.querySelector('.dropzone');
    zone.ondragover = (e) => {
      e.preventDefault();
      zone.classList.add('over');
    };
    zone.ondragleave = () => zone.classList.remove('over');
    zone.ondrop = (e) => {
      e.preventDefault();
      zone.classList.remove('over');
      parseFile(e.dataTransfer.files[0]);
    };
  }
  function formError(message) {
    const target = $('#import-status');
    if (!target) return;
    target.textContent = message;
    target.className = 'error';
    target.scrollIntoView({ block: 'nearest' });
  }
  async function parseFile(file) {
    if (!file) return;
    const version = ++uploadVersion;
    $('#import-status').textContent = 'Đang đọc tệp…';
    $('#import-status').className = '';
    const name = file.name,
      ext = name.toLowerCase().split('.').pop();
    try {
      if (!['pdf', 'docx', 'txt', 'json'].includes(ext))
        throw Error('Vui lòng chọn tệp PDF, DOCX, TXT hoặc JSON.');
      E.validateImportSize(file.size, ext);
      if (ext === 'pdf') {
        const data = await file.slice(0, 1024).text();
        if (!data.includes('%PDF-')) throw Error('Tệp này không phải là PDF hợp lệ.');
        if (version !== uploadVersion) return;
        const pages = await PdfView.inspect(file);
        if (version !== uploadVersion) return;
        pdfDraft = file;
        draft = null;
        editFile(name.slice(0, -4), 90, pages);
        return;
      }
      let txt;
      if (ext === 'docx') {
        await E.inspectDocx(file);
        if (version !== uploadVersion) return;
        if (!window.mammoth)
          await new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = 'assets/mammoth.js';
            s.onload = resolve;
            s.onerror = () => reject(Error('Không thể mở bộ đọc Word.'));
            document.head.append(s);
          });
        const doc = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        txt = doc.value;
        if (typeof txt !== 'string' || txt.length > E.importLimits.examTextChars)
          throw Error('Nội dung Word vượt giới hạn 2 triệu ký tự. Hãy chia nhỏ tệp.');
      } else txt = await file.text();
      if (version !== uploadVersion) return;
      draft = E.parseFileText(txt, name);
      pdfDraft = null;
      editFile(draft.title, draft.duration);
    } catch (e) {
      if (version === uploadVersion) {
        formError(e.message);
        if ($('#file')) $('#file').value = '';
      }
    }
  }
  function noKeyResult() {
    const n = exam.questions.filter((q, i) => E.progress(q, record.answers[i]) === 'done').length;
    main.innerHTML = `<section class="panel results"><div class="summary"><span class="feature-icon">${icon('FileCheck2', 24)}</span><div><div class="accent">${record.auto ? 'Hết giờ, đã lưu bài' : 'Đã lưu phiếu trả lời'}</div><h1>${esc(exam.title)}</h1><p>${timeOf(record.finished)} · Đã làm đủ ${n}/${exam.questions.length} câu</p></div></div><p class="note">Đề này chưa có đáp án. Khi bạn thêm bảng đáp án, các lượt thi đã lưu của đề sẽ được chấm lại.</p><div class="row-buttons">${btn('retry', icon('RotateCcw', 17) + 'Làm lại', 'outline')}${btn('review', icon('Eye', 17) + 'Xem bài làm', 'outline')}${btn('add-key', icon('ListChecks', 18) + 'Thêm đáp án', 'primary', `data-i="${exams.indexOf(exam)}"`)}</div></section>`;
  }
  function noKeySettings() {
    return `<div id="pdf-mode"><label class="mode-option"><input type="checkbox" id="no-key">Làm bài trước, thêm đáp án sau</label>
 <div id="with-key"><label class="field-label" for="key">Bảng đáp án</label><textarea id="key" rows="5" spellcheck="false" placeholder="${esc(PdfKey.template)}"></textarea>${keyHelp()}</div>
 <div id="no-key-settings" hidden><p class="note">Nhập số câu của từng phần theo thứ tự trong đề, điền 0 để bỏ qua một phần.</p>
 <div class="configure">${types.map((t, i) => `<label>${labels[t]}<input id="n-${t}" type="number" min="0" max="500" step="1" value="${[9, 6, 5, 5][i]}"></label>`).join('')}</div>
 <details><summary>Số ý và phương án mỗi câu</summary><div class="configure"><label>Ý Đúng / Sai<input id="n-tf-parts" type="number" min="1" max="12" value="4"></label><label>Ý ghép cột<input id="n-matches" type="number" min="1" max="12" value="4"></label><label>Số lựa chọn ở cột II<input id="n-choices" type="number" min="2" max="8" value="5"></label></div></details></div></div>`;
  }
  function keyHelp() {
    return `<p class="note">Mỗi dòng bắt đầu bằng số câu. Dùng Đ và S cho Đúng / Sai, một chữ A–D cho trắc nghiệm, nhiều chữ cho ghép cột hoặc số thập phân hay phân số cho trả lời ngắn.</p>`;
  }
  function keyDialog(i) {
    const ex = exams[i];
    if (!ex?.ungraded) return;
    modal(
      'Bổ sung đáp án',
      `<h3>${esc(ex.title)}</h3><p class="note">Nhập đáp án cho ${ex.questions.length} câu để chấm tất cả lượt thi đã lưu của đề này.</p><label class="field-label" for="new-key">Bảng đáp án</label><textarea id="new-key" rows="8" spellcheck="false" placeholder="${esc(PdfKey.template)}"></textarea>${keyHelp()}<div id="import-status" role="alert"></div>`,
      cancel + btn('apply-key', 'Lưu và chấm bài', 'primary', `data-i="${i}"`),
    );
  }
  async function applyKey(i, el) {
    const ex = exams[i];
    if (!ex?.ungraded) return;
    try {
      el.disabled = true;
      const next = E.normalizeExam(PdfKey.addKey(ex, $('#new-key').value));
      if (ex.pdf) next.pdf = ex.pdf;
      if (db) await storeExam('put', next);
      exams[i] = next;
      if (exam.id === next.id) exam = next;
      for (const rec of past) if (rec.examId === next.id) rec.score = E.score(next, rec.answers);
      saveHistory();
      if (record && record.examId === next.id) record.score = E.score(next, record.answers);
      const count = past.filter((row) => row.examId === next.id).length;
      navigate(view);
      notify(count ? 'Đã chấm ' + count + ' lượt thi.' : 'Đã lưu bảng đáp án.');
    } catch (e) {
      formError(e.message);
      el.disabled = false;
    }
  }
  function fromPdf(title, duration) {
    const number = (id) => {
      const content = $('#n-' + id).value.trim();
      return content === '' ? NaN : Number(content);
    };
    if ($('#no-key').checked)
      return PdfKey.blank(
        title,
        duration,
        Object.fromEntries(types.map((t) => [t, number(t)])),
        number('tf-parts'),
        number('matches'),
        number('choices'),
      );
    return PdfKey.build(title, duration, $('#key').value);
  }
  function editFile(name, duration, pages) {
    const contents = pdfDraft
      ? `<div class="file-row">${icon('FileCheck2', 19)} Đã kiểm tra PDF · ${pages} trang</div>` +
        noKeySettings()
      : `<div class="file-row">${icon('FileCheck2', 20)}${draft.questions.length} câu · ${esc(draft.subject)}</div><div class="help">${activeTypes(
          draft,
        )
          .map((t) => `<p>${esc(labels[t])} · ${draft.questions.filter((q) => q.type === t).length} câu</p>`)
          .join('')}<b>Câu 1</b><p>${math(draft.questions[0].prompt)}</p></div>`;
    modal(
      pdfDraft ? 'Tạo phiếu trả lời cho PDF' : 'Kiểm tra đề thi',
      `<label class="field-label" for="new-title">Tên đề</label><input id="new-title" value="${esc(name)}"><label class="field-label" for="new-duration">Thời gian làm bài (phút)</label><input id="new-duration" type="number" min="1" step="1" value="${duration}">${contents}<div id="import-status" role="alert"></div>`,
      btn('upload', 'Chọn tệp khác', 'outline') +
        btn('save-exam', icon('Check', 18) + 'Lưu và mở đề', 'primary'),
    );
  }
  async function saveExam(el) {
    try {
      el.disabled = true;
      const title = $('#new-title').value.trim(),
        duration = Number($('#new-duration').value);
      const obj = pdfDraft ? fromPdf(title, duration) : { ...draft, title, duration };
      const next = E.normalizeExam({ ...obj, id: newId() });
      if (pdfDraft) next.pdf = pdfDraft;
      let stored = false;
      if (db) {
        try {
          await storeExam('put', next);
          stored = true;
        } catch (e) {
          console.warn(e.message);
        }
      }
      exams.push(next);
      choose(next);
      navigate('room');
      notify(
        stored
          ? 'Đã thêm đề vào kho đề thi.'
          : 'Đã mở đề tạm thời. Trình duyệt không thể lưu tệp sau khi đóng trang.',
        !stored,
      );
    } catch (e) {
      formError(e.message);
      el.disabled = false;
    }
  }
  function checkTimer() {
    if (!session || !authorized()) return;
    const now = Date.now();
    if (view === 'library') catalog.tick(now);
    let changed = false;
    for (const ex of exams) {
      const active = ex.id === exam.id;
      const attempt = active ? session : read('session.' + ex.id);
      if (!attempt?.started || attempt.finished) continue;
      const secs = Math.max(0, ex.duration * 60 - Math.floor((now - attempt.started) / 1000));
      if (active && view === 'room') {
        document.querySelectorAll('.time').forEach((el) => {
          el.textContent = formatTime(secs);
          el.classList.toggle('urgent', secs < 300);
        });
        if (!secs) {
          finish(true);
          return;
        }
      } else if (!secs) {
        archive(ex, attempt, true);
        if (active) session = fresh();
        changed = true;
      }
    }
    if (changed) {
      if (view === 'history') historyPage();
      if (view === 'notebook') notebook.render();
      if (view === 'library') library();
      notify('Đã nộp bài hết giờ và lưu vào lịch sử thi.');
    }
  }
  function openRoom() {
    navigate('room');
    checkTimer();
  }
  function chooseByIndex(i) {
    choose(exams[i]);
    openRoom();
  }
  function profileDialog() {
    const description = admin
      ? `<b>${icon('ShieldCheck',18)} Quản trị viên</b><label for="profile-name" class="field-label">Tên hiển thị khi thi</label><input id="profile-name" maxlength="60" value="${esc(profile)}">`
      : `<h3>${esc(account.name)}</h3><p>Học sinh · Mã có hiệu lực đến ${timeOf(account.expires)}.</p>`;
    modal('Tài khoản', `<div class="account-menu">${description}${gradebook ? btn('grades', icon('ChartNoAxesCombined', 17) + 'Điểm học sinh', 'text') : ''}<p class="note">Bài làm được lưu trên trình duyệt này. Đồng hồ thi vẫn chạy sau khi đăng xuất.</p></div>`,
      btn('logout',icon('LogOut',17)+'Đăng xuất','outline') + (admin ? btn('save-profile','Lưu tên','primary') : btn('close','Đóng','primary')));
  }
  function returnPdf() {
    const pdf = $('#preview-pdf #pdf');
    if (pdf && $('.workspace')) $('.workspace').prepend(pdf);
  }
  dlg.addEventListener('cancel', (e) => {e.preventDefault(); close();});
  dlg.addEventListener('close', () => { if (!dlg.open) {admin?.clear();dlg.replaceChildren();} });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) {
      const r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    }
  });
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-do]');
    if (!el || el.disabled || !authorized()) return;
    if (el.tagName === 'A') {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
    }
    const a = el.dataset.do,
      i = Number(el.dataset.i || 0);
    if (view === 'room' && session.started && !remaining()) {
      finish(true);
      return;
    }
    if (view === 'library' && catalog.action(a,el)) return;
    if (view === 'notebook' && a.startsWith('book-')) {notebook.action(a,el);return;}
    if (a.startsWith('drill-')) { practice.action(a,el); return; }
    if (view === 'practice' && ['option','tf'].includes(a)) {
      if (a === 'tf') practice.answer(el.dataset.value === 'true',Number(el.dataset.part));
      else practice.answer(el.dataset.value);
      return;
    }
    switch (a) {
      case 'logout':
        ended = true;
        close();
        gradebook?.stop();
        sender?.stop();
        db?.close();
        signOut(false, historyWrite);
        break;
      case 'grades':
        if (gradebook) navigate('grades');
        break;
      case 'grade-clear': case 'grade-reload': case 'grade-more':
        if (gradebook && view === 'grades') gradebook.action(a);
        break;
      case 'score-retry':
        sender?.again();
        break;
      case 'admin':
        if (admin) navigate('admin');
        break;
      case 'toggle-theme':
        window.ThiThuTheme?.toggle();
        header();
        break;
      case 'toggle-expand':
        setExpanded(!expanded);
        break;
      case 'edit-group': case 'save-group': case 'roster-filter': case 'roster-reset': case 'batch-open': case 'batch-create': case 'copy-invite':
      case 'show-ticket': case 'renew-ticket': case 'confirm-renew': case 'copy-ticket':
      case 'backup-roster': case 'download-ticket': case 'find-student': case 'new-student':
      case 'revoke-ticket': case 'confirm-revoke': case 'refresh-roster': case 'connect-sync':
      case 'copy-registry': case 'check-update': case 'show-pending':
      case 'receive-update': case 'preview-update': case 'apply-transfer':
      case 'discard-update': case 'confirm-discard': case 'send-update': case 'sync-help':
        if (admin && view === 'admin') await admin.action(a,el);
        break;
      case 'practice':
        practice.setup(exams[i]);
        break;
      case 'retry-from-book':
        if(gradedReview()&&record?.fromBook)practice.fromBook(exam,record,[record.index]);
        break;
      case 'practice-result':
        if (view === 'result' && record) practice.setup(exam,record,el.dataset.group);
        break;
      case 'resume-incomplete': case 'resume-flagged': {
        if (!exams[i]) break;
        chooseByIndex(i);
        if (view !== 'room') break;
        const target = a === 'resume-incomplete' ? progressSummary(session).partial[0] : session.marks[0];
        if (target !== undefined) jump(target, a === 'resume-incomplete');
        break;
      }
      case 'close':
        close();
        break;
      case 'room':
        openRoom();
        break;
      case 'notebook':
      case 'library':
      case 'video':
      case 'history':
        navigate(a);
        break;
      case 'profile':
        profileDialog();
        break;
      case 'save-profile':
        if (!admin || !$('#profile-name')) return;
        profile = $('#profile-name').value.trim() || account.name;
        save('profile', profile);
        header();
        close();
        notify('Đã lưu thông tin.');
        break;
      case 'preview':
        preview();
        break;
      case 'exam-info':
        examInfo();
        break;
      case 'start':
        close();
        start();
        break;
      case 'jump':
        jump(i, el.hasAttribute('data-resume') || el.classList.contains('partial'));
        break;
      case 'option':
        answer(session.answers[session.index] === el.dataset.value ? null : el.dataset.value);
        break;
      case 'tf':
        answer(el.dataset.value === 'true', Number(el.dataset.part));
        break;
      case 'mark': {
        const m = session.marks,
          j = session.index;
        if (m.includes(j)) m.splice(m.indexOf(j), 1);
        else m.push(j);
        persist();
        question();
        refreshAside();
        break;
      }
      case 'map':
        modal('Chuyển câu hỏi', mapContent(), btn('close', 'Đóng', 'outline'), 'map-modal');
        break;
      case 'submit':
        if (!session.started) start();
        askSubmit();
        break;
      case 'send':
        finish();
        break;
      case 'result':
        navigate('result');
        break;
      case 'review':
        record.index = i;
        navigate('review');
        break;
      case 'open-result': {
        const item = past[i];
        const ex = exams.find((x) => x.id === item.examId);
        if (ex) {
          choose(ex);
          record = { ...item };
          navigate('result');
        }
        break;
      }
      case 'retry':
        if (session.started)
          modal(
            'Bạn đang làm đề này',
            '<p>Tiếp tục lượt thi đang lưu hoặc bắt đầu lại và bỏ câu trả lời của lượt đang làm.</p>',
            btn('room', 'Làm tiếp', 'outline') + btn('reset', 'Làm lại từ đầu', 'primary'),
          );
        else openRoom();
        break;
      case 'reset':
        session = fresh();
        persist();
        openRoom();
        break;
      case 'open-exam':
        chooseByIndex(i);
        break;
      case 'upload':
        upload();
        break;
      case 'txt':
      case 'json':
        downloadTemplate(a);
        break;
      case 'save-exam':
        await saveExam(el);
        break;
      case 'add-key':
        keyDialog(i);
        break;
      case 'apply-key':
        await applyKey(i, el);
        break;
      case 'remove':
        if (exams[i] && !publicCode(exams[i]))
          modal(
            'Gỡ đề khỏi kho?',
            `<p>Gỡ “${esc(exams[i].title)}” và bài đang làm khỏi trình duyệt này? Điểm đã lưu trong lịch sử vẫn còn, nhưng bạn sẽ không xem lại được lời giải của đề đã gỡ.</p>`,
            cancel + btn('confirm-remove', 'Gỡ đề', 'danger', `data-i="${i}"`),
          );
        break;
      case 'confirm-remove': {
        if (!exams[i] || publicCode(exams[i])) break;
        const ex = exams[i];
        try {
          if (db) await storeExam('delete', ex.id);
          save('session.' + ex.id, null);
          save('practice.' + ex.id, null);
          save('book-session.' + ex.id, null);
          save('corrections.' + ex.id, null);
          catalog.forget(ex.id);
          exams.splice(i, 1);
          if (ex.id === exam.id) choose(sample);
          navigate('library');
          notify('Đã gỡ đề.');
        } catch {
          notify('Không thể gỡ đề.', true);
        }
        break;
      }
    }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!authorized()) return;
    if (el.matches('.matching select') && view === 'practice') practice.answer(el.value || null, Number(el.dataset.part));
    if (el.id === 'file') parseFile(el.files[0]);
    if (el.id === 'no-key') {
      $('#with-key').hidden = el.checked;
      $('#no-key-settings').hidden = !el.checked;
    }
    if (el.matches('.matching select') && view === 'room') answer(el.value || null, Number(el.dataset.part));
  });
  main.addEventListener('input', (e) => {
    if (!authorized()) return;
    if (e.target.id === 'short' && view === 'practice') practice.answer(e.target.value);
    if (e.target.id === 'short' && view === 'room') answer(e.target.value);
  });
  document.addEventListener('keydown', (e) => {
    if (
      dlg.open ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.target.matches('input,textarea,select') ||
      !authorized() || !['room', 'review', 'practice'].includes(view)
    )
      return;
    if (e.key === 'Escape' && expanded && !dlg.open) {
      e.preventDefault();
      setExpanded(false);
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const delta = e.key === 'ArrowLeft' ? -1 : 1;
      if (view === 'practice') practice.move(delta);
      else jump(current().index + delta);
    }
  });
  async function init() {
    await admin?.load();
    try {
      await openDB();
      const stored = await storeExam('getAll');
      for (const raw of stored) {
        try {
          const ex = E.normalizeExam(raw);
          if (raw.pdf instanceof Blob) ex.pdf = raw.pdf;
          exams.push(ex);
        } catch {
          /* Preserve the usable part of the library. */
        }
      }
    } catch {
      db = null;
    }
    for (const row of past) {
      const ex = exams.find((x) => x.id === row.examId);
      if (ex && !ex.ungraded && !row.score) row.score = E.score(ex, row.answers);
    }
    const params = new URLSearchParams(location.search);
    const requested = params.get('de') || document.body.dataset.exam;
    const code = requested?.toLowerCase();
    const linked = publicExams.get(code === '02' ? 'lh02' : code === 'sca1' ? '31' : code);
    const prior = exams.find((x) => x.id === read('selected'));
    choose(linked || prior || sample, false);
    sender?.resume();
    if (params.get('diem') === '1' && gradebook) navigate('grades');
    else if (params.get('quantri') === '1') navigate(admin ? 'admin' : 'library');
    else if (isVideoLink(requestedVideo)) navigate('video');
    else if (document.body.dataset.admin === '1') navigate(admin ? 'admin' : 'library');
    else if (params.get('so')==='1'&&!requested) navigate('notebook');
    else if (params.get('kho') === '1' || (!requested && !prior)) navigate('library');
    else if (requested && !linked) {
      navigate('library');
      notify('Không tìm thấy đề theo liên kết. Hãy chọn một đề trong kho.', true);
    } else openRoom();
    checkTimer();
    setInterval(checkTimer, 500);
    document.addEventListener('visibilitychange', checkTimer);
  }
  await init();
  return () => {
    ended = true;
    disposeLesson?.();
    disposeLesson = null;
    gradebook?.dispose();
    sender?.stop();
    document.removeEventListener('fullscreenchange', onFsChange);
    document.removeEventListener('webkitfullscreenchange', onFsChange);
    db?.close();
  };
};
