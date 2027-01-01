'use strict';
// Library and history views. Keep exam IDs and original array indexes through filtering and sorting.
window.createExamCatalog = function ({
  exams,
  getPast,
  read,
  save,
  btn,
  esc,
  icon,
  publicCode,
  sample,
  scoreText,
  timeOf,
  formatTime,
  bookShortcut,
  delivery = () => '',
}) {
  const S = window.ExamStudy;
  const $ = (s) => document.querySelector(s);
  const main = $('#main');
  const titles = {
    lh01: ['Đề 01', 'Lê Hoàng · ThS. Phạm Hoàng Điệp'],
    lh02: ['Đề 02', 'Lê Hoàng · ThS. Phạm Hoàng Điệp'],
    '07': ['Đề 07', 'PEDA EDU'],
    11: ['Đề 11', 'Đề tham khảo Toán V-SAT'],
    17: ['Đề 17', 'Hàm số · VSAT Số EZ'],
    18: ['Đề 18', 'Kiểm tra – Đề 2'],
    19: ['Đề 19', 'VSAT – Đề 03'],
    31: ['Đề 31', 'PEDA EDU · Đề 1 của SCA EDU'],
    32: ['Đề 32', 'Trung tâm Thành Công'],
    '01': ['Đề mẫu', 'ThiThử · Toán tổng hợp'],
  };
  const filters = {
    all: 'Tất cả',
    active: 'Đang làm',
    finished: 'Đã thi',
    saved: 'Yêu thích',
    own: 'Đề của tôi',
  };
  const sortNames = {
    default: 'Mặc định',
    recent: 'Gần đây',
    duration: 'Thời gian ngắn',
    size: 'Ít câu trước',
  };
  const state = { search: '', filter: 'all', sort: 'default', history: '' };
  const favorites = () => new Set(read('favorites', []));
  function forget(id) {
    const fav = favorites();
    if (fav.delete(id)) save('favorites', [...fav]);
  }
  function entries() {
    const fav = favorites(),
      past = getPast();
    return exams.map((ex, i) => {
      const ss = read('session.' + ex.id);
      const timed = !!(ss?.started || ss?.marks?.length) && !ss.finished;
      const drill = S.saved(ex, read('practice.' + ex.id));
      const practice = drill && drill.checked.length < drill.order.length ? drill : null;
      const code = publicCode(ex);
      const latest = past.findIndex((r) => r.examId === ex.id);
      const last = past[latest];
      const [name, source] = titles[code] || [
        ex.title,
        ex.source || (ex.pdf ? 'Tệp PDF của tôi' : 'Đề của tôi'),
      ];
      const recent = Math.max(ss?.updated || ss?.started || 0, drill?.updated || 0, last?.finished || 0);
      return {
        ex,
        i,
        name,
        source,
        ss,
        code,
        latest,
        last,
        practice,
        timed,
        recent,
        all: true,
        active: timed || !!practice,
        finished: !!last,
        saved: fav.has(ex.id),
        own: !code,
      };
    });
  }
  function status(row) {
    const { ex, i, ss, timed, practice, last, latest } = row;
    if (timed) {
      const stats = S.summary(ex, ss);
      const count = stats.done.length,
        total = ex.questions.length;
      const note = stats.partial.length
        ? btn(
            'resume-incomplete',
            'Làm tiếp ' + stats.partial.length + ' câu dở' + icon('ArrowRight', 13),
            'inline-link',
            `data-i="${i}"`,
          )
        : ss.marks.length
          ? btn(
              'resume-flagged',
              icon('Flag', 13) + ss.marks.length + ' câu đã đánh dấu',
              'inline-link',
              `data-i="${i}"`,
            )
          : '';
      return `<div class="card-progress"><div><b>${count}/${total} câu</b>${note}<time data-timer="${i}">${formatTime(S.due(ex, ss, Date.now()))}</time></div><div class="progress"><div style="width:${(100 * count) / total}%"></div></div></div>`;
    }
    if (practice)
      return `<div class="card-progress"><div><b>Đang luyện tập</b><span>Đã kiểm tra ${practice.checked.length}/${practice.order.length} câu</span></div><div class="progress"><div style="width:${(100 * practice.checked.length) / practice.order.length}%"></div></div></div>`;
    if (last)
      return `<div class="last-result"><span>${last.score ? 'Lần gần nhất <b>' + scoreText(last.score.points) + '/150</b>' : 'Đã lưu phiếu trả lời'}</span>${btn('open-result', 'Xem lại' + icon('ChevronRight', 14), 'inline-link', `data-i="${latest}" aria-label="Xem lại ${esc(ex.title)}"`)}</div>`;
    return '';
  }
  function card(row) {
    const { ex, i, code, name, source, timed, practice, saved, active, own } = row;
    const title = code
      ? `<a href="?de=${code}" data-do="open-exam" data-i="${i}" title="${esc(ex.title)}" aria-label="${esc(ex.title)}">${esc(name)}</a>`
      : esc(name);
    const label = timed ? 'Tiếp tục làm bài' : 'Mở đề thi';
    const open = btn(
      'open-exam',
      label + icon('ArrowRight', 16),
      timed ? 'primary' : 'outline',
      `data-i="${i}" data-code="${code || ''}" aria-label="${label} · ${esc(ex.title)}"`,
    );
    const favoriteLabel = (saved ? 'Bỏ yêu thích' : 'Yêu thích') + ' · ' + ex.title;
    const favorite = btn(
      'favorite',
      icon('Bookmark', 20),
      'save-paper',
      `data-i="${i}" title="${esc(favoriteLabel)}" aria-label="${esc(favoriteLabel)}" aria-pressed="${saved}"`,
    );
    const remove = own
      ? btn(
          'remove',
          icon('Trash2', 17),
          'close',
          `aria-label="Gỡ đề ${esc(ex.title)}" data-i="${i}" title="Gỡ đề"`,
        )
      : '';
    const study = ex.ungraded
      ? btn('add-key', 'Thêm đáp án', 'text', `data-i="${i}"`)
      : btn(
          'practice',
          icon('NotebookPen', 16) + (practice ? 'Luyện tiếp' : 'Luyện tập'),
          'text',
          `data-i="${i}" aria-label="${practice ? 'Luyện tiếp' : 'Luyện tập'} · ${esc(ex.title)}"`,
        );
    const key = ex.ungraded
      ? 'Chưa có đáp án'
      : ex === sample
        ? 'Tự soạn'
        : ex.keyNote
          ? 'Đã đối chiếu'
          : ex.edits
            ? 'Tham khảo'
            : 'Có đáp án';
    return `<article class="list-row paper-card ${active ? 'in-progress' : ''}" data-paper="${code || 'upload'}">
      <div class="paper-cover">${window.ExamCovers[code || 'upload']}<div class="cover-type">${own ? esc(ex.subject) : 'V-SAT Toán'}</div><h3>${title}</h3>${favorite}</div>
      <div class="paper-info"><p class="paper-source" title="${esc(ex.source || source)}">${esc(source)}</p>
        <div class="paper-meta"><span>${icon('FileText', 15)}${ex.questions.length} câu</span><span>${icon('Clock3', 15)}${ex.duration} phút</span><span title="${esc(ex.edits ? 'Đáp án ' + key.toLowerCase() : key)}">${icon(ex.keyNote ? 'BadgeCheck' : ex.ungraded ? 'CircleHelp' : 'BookOpenCheck', 15)}${key}</span></div>
        ${status(row)}<div class="row-buttons">${study}${remove}${open}</div>
      </div></article>`;
  }
  function filterList() {
    const data = entries();
    const matches = data.filter((r) =>
      S.matches(
        state.search,
        r.name,
        r.source,
        r.ex.title,
        r.ex.subject,
        r.ex.source,
        r.code,
        r.code === '31' ? 'sca1 sca 1' : '',
        r.own ? 'đề của tôi' : 'v-sat',
        r.ex.pdf ? 'pdf' : '',
      ),
    );
    const visible = matches.filter((r) => r[state.filter]);
    const compare = {
      default: (a, b) => Number(b.active) - Number(a.active) || (a.active ? b.recent - a.recent : 0),
      recent: (a, b) => b.recent - a.recent,
      duration: (a, b) => a.ex.duration - b.ex.duration,
      size: (a, b) => a.ex.questions.length - b.ex.questions.length,
    };
    visible.sort(compare[state.sort]);
    for (const button of document.querySelectorAll('.shelf-tabs [data-filter]')) {
      const key = button.dataset.filter;
      button.setAttribute('aria-pressed', key === state.filter);
      button.querySelector('span').textContent = matches.filter((r) => r[key]).length;
    }
    $('#search-reset').hidden = !state.search;
    $('#shelf-total').textContent =
      `${visible.length} đề · ${visible.reduce((sum, r) => sum + r.ex.questions.length, 0)} câu hỏi`;
    const message = state.search.trim()
      ? 'Không tìm thấy đề phù hợp'
      : {
          saved: 'Bạn chưa đánh dấu đề yêu thích',
          active: 'Bạn chưa có bài đang làm',
          finished: 'Bạn chưa nộp bài nào',
          own: 'Bạn chưa tải đề lên',
        }[state.filter];
    const own = state.filter === 'own' && !state.search.trim();
    const emptyAction = own
      ? btn('upload', icon('CloudUpload') + 'Tải đề lên', 'primary')
      : btn('clear-filters', 'Xem tất cả đề', 'outline');
    $('#shelf-list').innerHTML =
      visible.map(card).join('') ||
      `<div class="panel empty-state"><div class="feature-icon">${icon(state.filter === 'saved' ? 'Bookmark' : 'FileSearch', 24)}</div><h2>${message}</h2>${state.filter === 'saved' && !state.search.trim() ? '<p>Nhấn biểu tượng dấu trang trên đề để lưu vào đây.</p>' : ''}${emptyAction}</div>`;
  }
  function library() {
    main.innerHTML = `<section class="collection shelf" aria-labelledby="shelf-title">
      <div class="shelf-heading"><div><h1 id="shelf-title">Kho đề thi</h1><p id="shelf-total" role="status" aria-atomic="true"></p></div>
      <div class="shelf-actions">${bookShortcut()}<div class="shelf-search">${icon('Search', 19)}<input id="paper-search" type="search" aria-label="Tìm đề theo tên, số đề hoặc nguồn" placeholder="Tìm tên đề, số đề hoặc nguồn…" value="${esc(state.search)}" autocomplete="off" maxlength="120">${btn('clear-search', icon('X', 17), 'close', 'id="search-reset" aria-label="Xóa từ khóa"')}</div></div></div>
      <div class="shelf-tools"><div class="shelf-tabs" role="group" aria-label="Lọc đề thi">${Object.entries(
        filters,
      )
        .map(([key, label]) => btn('filter-papers', label + ' <span></span>', '', `data-filter="${key}"`))
        .join('')}</div>
      <label class="shelf-sort">${icon('ListFilter', 17)}<select id="paper-sort" aria-label="Sắp xếp đề thi">${Object.entries(
        sortNames,
      )
        .map(
          ([key, label]) =>
            `<option value="${key}" ${state.sort === key ? 'selected' : ''}>${label}</option>`,
        )
        .join('')}</select>${icon('ChevronDown', 15)}</label></div>
      <div id="shelf-list"></div><p class="shelf-note">${icon('CloudCheck', 16)}Đề tải lên, đề yêu thích và tiến độ được lưu trên trình duyệt này.</p>
    </section>`;
    filterList();
  }
  function tick(now) {
    for (const el of document.querySelectorAll('[data-timer]')) {
      const ex = exams[Number(el.dataset.timer)];
      if (!ex) continue;
      const ss = read('session.' + ex.id);
      const seconds = S.due(ex, ss, now),
        value = formatTime(seconds);
      if (el.textContent !== value) el.textContent = value;
      el.classList.toggle('urgent', seconds < 300);
    }
  }
  function historyPage() {
    const past = getPast();
    const titles = new Map(past.map((r) => [r.examId, r.title]));
    if (!titles.has(state.history)) state.history = '';
    const visible = past
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => !state.history || r.examId === state.history);
    const stats = S.totals(visible.map(({ r }) => r));
    const scores = stats.recent
      .map((r) => {
        const label = esc(r.title) + ' · ' + timeOf(r.finished) + ' · ' + scoreText(r.score.points) + '/150';
        return btn(
          'open-result',
          `<b>${scoreText(r.score.points)}</b><i style="height:${Math.max(2, (r.score.points * 100) / 150)}%"></i>`,
          'score-bar',
          `title="${label}" aria-label="${label}" data-i="${past.indexOf(r)}"`,
        );
      })
      .join('');
    const summary = visible.length
      ? `<div class="history-summary panel"><div class="counts">
      <div><b>${visible.length}</b>Lượt thi</div><div><b>${stats.graded ? scoreText(stats.average) : '—'}</b>Trung bình</div><div><b>${stats.graded ? scoreText(stats.best) : '—'}</b>Cao nhất</div></div>
      ${scores ? `<div class="score-chart"><p>Điểm ${stats.recent.length} lượt gần nhất <span>Thang 150</span></p><div>${scores}</div></div>` : ''}</div>`
      : '';
    const rows = visible
      .map(({ r, i }) => {
        const exists = exams.some((ex) => ex.id === r.examId);
        return `<article class="list-row history-item"><span class="feature-icon">${icon(r.score ? 'ClipboardCheck' : 'FileText', 23)}</span><div class="row-text"><h3>${esc(r.title)}</h3>
        <p>${timeOf(r.finished)} · ${formatTime(Math.max(0, Math.floor((r.finished - r.started) / 1000)))}${r.auto ? ' · Tự nộp' : ''}</p>${delivery(r)}</div>
        <div class="row-buttons"><b>${r.score ? scoreText(r.score.points) + '/150' : 'Chưa chấm'}</b>${exists ? btn('open-result', 'Xem lại' + icon('ChevronRight', 16), 'outline', `data-i="${i}"`) : '<small>Đã gỡ đề</small>'}</div></article>`;
      })
      .join('');
    main.innerHTML = `<section class="collection shelf history-view"><div class="shelf-heading"><div><h1>Lịch sử thi</h1><p>${visible.length} lượt thi · Lưu trên trình duyệt này</p></div>
      <div class="shelf-actions">${bookShortcut()}${past.length ? `<label class="shelf-sort">${icon('ListFilter', 17)}<select id="history-filter" aria-label="Lọc lịch sử theo đề"><option value="">Tất cả đề thi</option>${[...titles].map(([id, title]) => `<option value="${esc(id)}" ${state.history === id ? 'selected' : ''}>${esc(title)}</option>`).join('')}</select>${icon('ChevronDown', 15)}</label>` : ''}</div></div>
      ${summary}<div class="panel history-list">${rows || `<div class="empty-state"><div class="feature-icon">${icon('History', 25)}</div><h2>Bạn chưa nộp bài thi nào</h2><p>Hoàn thành một đề để xem điểm và lời giải tại đây.</p>${btn('library', 'Chọn đề thi' + icon('ArrowRight', 17), 'primary')}</div>`}</div>
      ${rows ? '<p class="shelf-note">Lưu tối đa 100 lượt thi gần nhất. Điểm trung bình chỉ tính các bài đã chấm.</p>' : ''}</section>`;
  }
  function action(a, el) {
    switch (a) {
      case 'filter-papers':
        state.filter = el.dataset.filter;
        break;
      case 'clear-filters':
        state.filter = 'all';
      // Also reset any search term that would leave the shelf empty.
      case 'clear-search':
        state.search = $('#paper-search').value = '';
        $('#paper-search').focus();
        break;
      case 'favorite': {
        const fav = favorites(),
          id = exams[Number(el.dataset.i)].id;
        if (fav.has(id)) fav.delete(id);
        else fav.add(id);
        save('favorites', [...fav]);
        break;
      }
      default:
        return false;
    }
    filterList();
    if (a === 'favorite')
      document.querySelector(`.save-paper[data-i="${Number(el.dataset.i)}"]`)?.focus({ preventScroll: true });
    return true;
  }
  main.addEventListener('input', ({ target }) => {
    if (target.id === 'paper-search') {
      state.search = target.value;
      filterList();
    }
  });
  main.addEventListener('change', ({ target }) => {
    if (target.id === 'paper-sort') {
      state.sort = target.value;
      filterList();
    }
    if (target.id === 'history-filter') {
      state.history = target.value;
      historyPage();
      $('#history-filter')?.focus();
    }
  });
  return { library, historyPage, action, tick, forget };
};
