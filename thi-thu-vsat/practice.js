'use strict';
// Practice never writes to timed attempts or to the score history.
window.createExamPractice = function ({
  read,
  save,
  btn,
  icon,
  esc,
  labels,
  symbols,
  modal,
  close,
  notify,
  expandButton,
  open,
  problem,
  paintAnswer,
  shortFeedback,
  updatePartStatus,
  recordCorrect,
}) {
  const E = window.ExamEngine,
    S = window.ExamStudy;
  const $ = (s) => document.querySelector(s);
  const main = $('#main');
  let ex, drill, options;
  const saved = (paper) => S.saved(paper, read('practice.' + paper.id));
  function persist() {
    drill.updated = Date.now();
    save((drill.notebook ? 'book-session.' : 'practice.') + ex.id, drill);
  }
  function setup(paper, record = null, preferred = 'all') {
    if (!paper || paper.ungraded) return;
    const groups = S.groups(paper, record);
    const choices = [];
    const add = (key, name, ids) => {
      if (ids.length) choices.push({ key, name, ids });
    };
    if (record) {
      add('missed', 'Câu sai và bỏ trống', groups.missed);
      add('wrong', 'Câu chưa đúng hết', groups.wrong);
      add('blank', 'Câu bỏ trống', groups.blank);
      add('flagged', 'Câu đã đánh dấu', groups.flagged);
    }
    const all = paper.questions.map((_, i) => i);
    add('all', 'Tất cả câu hỏi', all);
    for (const key of Object.keys(labels))
      add(
        key,
        labels[key],
        all.filter((i) => paper.questions[i].type === key),
      );
    const prior = saved(paper);
    const continuing = prior && prior.checked.length < prior.order.length;
    options = { paper, choices, record, prior };
    const first = choices.find((c) => c.key === preferred) || choices[0];
    const active = read('session.' + paper.id)?.started;
    modal(
      'Luyện tập',
      `<p class="lead">${esc(paper.title)}</p><p>Không tính giờ. Kiểm tra từng câu để xem đáp án và lời giải. Điểm thi đã nộp được giữ nguyên.</p>
      ${active ? '<p class="practice-notice">Đồng hồ của lượt thi đang làm vẫn chạy.</p>' : ''}
      ${continuing ? `<div class="resume-drill"><div><b>${esc(prior.name)}</b><p>Đã kiểm tra ${prior.checked.length}/${prior.order.length} câu</p></div>${btn('drill-resume', 'Luyện tiếp' + icon('ArrowRight', 16), 'outline teal')}</div>` : ''}
      <label for="drill-type" class="field-label">Nhóm câu hỏi</label><select id="drill-type">${choices.map((c) => `<option value="${c.key}" ${c === first ? 'selected' : ''}>${esc(c.name)} (${c.ids.length} câu)</option>`).join('')}</select>
      <label for="drill-count" class="field-label">Số câu luyện</label><select id="drill-count"></select>
      <label class="mode-option"><input type="checkbox" id="drill-shuffle">Trộn thứ tự câu hỏi</label>
      ${continuing ? '<p class="note">Bắt đầu lượt mới sẽ thay thế lượt luyện dở của đề này.</p>' : ''}`,
      btn('close', 'Quay lại', 'outline') +
        btn(
          'drill-begin',
          icon('CirclePlay', 17) + (continuing ? 'Bắt đầu lượt mới' : 'Bắt đầu luyện'),
          'primary',
        ),
      'practice-dialog',
    );
    function counts() {
      const choice = choices.find((c) => c.key === $('#drill-type').value);
      const length = choice.ids.length;
      $('#drill-count').innerHTML =
        `<option value="${length}">Tất cả ${length} câu</option>` +
        [1, 3, 5, 10, 15, 20, 25, 50]
          .filter((n) => n < length)
          .map((n) => `<option value="${n}">${n} câu</option>`)
          .join('');
    }
    $('#drill-type').onchange = counts;
    counts();
  }
  function fromBook(paper, record, indices, resume = false) {
    if (!paper || paper.ungraded || !record?.idx || !indices.length) return;
    const prior = S.saved(paper, read('book-session.' + paper.id));
    const continuing =
      prior?.notebook && prior.recordId === record.idx && prior.checked.length < prior.order.length;
    if (resume && continuing) return launch(paper, prior);
    const active = read('session.' + paper.id)?.started;
    const next = S.begin(paper, S.pick(paper, indices), 'Sổ câu sai', record.idx);
    if (!next) return;
    next.notebook = true;
    if (!continuing && !active) return launch(paper, next);
    options = { paper, prior: continuing ? prior : null, next };
    modal(
      'Ôn lại trong Sổ câu sai',
      `<p class="lead">${esc(paper.title)}</p>
      <p>Ôn ${indices.length} câu đã chọn. Điểm thi và lượt luyện tập thông thường được giữ nguyên.</p>
      ${active ? '<p class="practice-notice">Đồng hồ của lượt thi đang làm vẫn chạy.</p>' : ''}
      ${continuing ? `<p>Lượt ôn đang lưu đã kiểm tra ${prior.checked.length}/${prior.order.length} câu. Bắt đầu lượt mới sẽ thay lượt ôn đó.</p>` : ''}`,
      (continuing ? btn('drill-resume', 'Luyện tiếp', 'outline') : btn('close', 'Quay lại', 'outline')) +
        btn('drill-book-begin', continuing ? 'Bắt đầu lượt mới' : 'Bắt đầu ôn', 'primary'),
      'practice-dialog',
    );
  }
  function launch(paper, data) {
    if (!data) return;
    ex = paper;
    drill = data;
    options = null;
    persist();
    open(paper);
  }
  function render() {
    main.innerHTML = `<section class="study-header"><div><div class="study-heading">${icon('NotebookPen', 17)} Luyện tập · ${esc(drill.name)}</div><h1>${esc(ex.title)}</h1></div>${drill.notebook ? btn('notebook', icon('BookMarked', 17) + 'Sổ câu sai', 'outline') : btn('library', icon('LibraryBig', 17) + 'Kho đề thi', 'outline')}</section>
      <div id="toolbar"></div><div class="workspace drill-work ${ex.pdf ? 'with-pdf' : ''}">${ex.pdf ? '<div class="panel" id="pdf"></div>' : ''}<div class="panel" id="question"></div><aside class="panel" id="aside"></aside></div>`;
    question();
    if (ex.pdf) window.PdfView.open($('#pdf'), ex.pdf);
  }
  function map(stats) {
    const nums = drill.order
      .map((i) => {
        const status = stats.statuses[i],
          here = i === drill.index,
          marked = drill.marks.includes(i);
        const state =
          status === 'todo'
            ? E.progress(ex.questions[i], drill.answers[i])
            : status === 'correct'
              ? 'done'
              : 'incorrect';
        const label =
          status === 'todo'
            ? state === 'partial'
              ? 'Chưa làm hết'
              : state === 'done'
                ? 'Chờ kiểm tra'
                : 'Chưa làm'
            : status === 'correct'
              ? 'Đúng'
              : 'Chưa đúng';
        const desc = 'Câu ' + S.questionNumber(ex, i) + ', ' + label + (marked ? ', đã đánh dấu' : '');
        return btn(
          'drill-jump',
          String(S.questionNumber(ex, i)),
          `number ${status === 'todo' && state === 'done' ? 'pending-check' : state} ${here ? 'at' : ''} ${marked ? 'marked' : ''}`,
          `data-i="${i}" aria-label="${desc}" title="${desc}" ${here ? 'aria-current="step"' : ''}`,
        );
      })
      .join('');
    return `<div class="map-title"><h3>Đã kiểm tra</h3><strong>${drill.checked.length}/${drill.order.length}</strong></div><div class="progress"><div style="width:${(100 * drill.checked.length) / drill.order.length}%"></div></div><div class="numbers">${nums}</div>
      <div class="legend"><span><i class="done"></i>Đúng</span><span><i class="incorrect"></i>Chưa đúng</span><span><i class="empty"></i>Chưa kiểm tra</span></div>`;
  }
  function sidebar(stats) {
    const action = stats.todo.length
      ? btn(
          drill.notebook ? 'notebook' : 'library',
          icon('Save', 17) + (drill.notebook ? 'Lưu và về sổ' : 'Lưu và về kho'),
          'outline wide',
        )
      : btn('drill-finish', 'Xem tổng kết', 'primary wide');
    const old = $('#aside .numbers')?.scrollTop || 0;
    $('#aside').innerHTML =
      `<div class="timer"><span>${icon('Target', 18)}Câu đúng</span><strong>${stats.correct.length}/${drill.order.length}</strong></div><div class="map">${map(stats)}${action}</div>`;
    const grid = $('#aside .numbers');
    grid.scrollTop = old;
    const item = grid.querySelector('.at');
    if (grid.scrollHeight > grid.clientHeight && item) {
      const box = grid.getBoundingClientRect(),
        rect = item.getBoundingClientRect();
      if (rect.top < box.top || rect.bottom > box.bottom)
        grid.scrollTop += rect.top - box.top - (box.height - rect.height) / 2;
    }
    $('#toolbar').innerHTML =
      btn(
        'drill-map',
        icon('LayoutGrid', 17) + drill.checked.length + '/' + drill.order.length + ' câu',
        'text',
        'aria-label="Danh sách câu luyện"',
      ) + action;
  }
  function question() {
    const i = drill.index,
      q = ex.questions[i],
      stats = S.drillStats(ex, drill);
    const checked = stats.statuses[i] !== 'todo',
      marked = drill.marks.includes(i);
    const hint = !checked && q.items ? '<span id="part-status" role="status"></span>' : '';
    const step = drill.order.indexOf(i);
    const back = btn(
      'drill-jump',
      icon('ChevronLeft', 17) + 'Câu trước',
      'outline',
      `data-i="${drill.order[step - 1]}" ${step === 0 ? 'disabled' : ''}`,
    );
    const next = checked
      ? stats.next === null
        ? btn('drill-finish', 'Xem tổng kết', 'primary')
        : btn('drill-jump', 'Câu tiếp' + icon('ChevronRight', 17), 'primary', `data-i="${stats.next}"`)
      : btn('drill-check', icon('Check', 17) + 'Kiểm tra', 'primary');
    const result =
      stats.statuses[i] === 'correct'
        ? 'Chính xác'
        : E.progress(q, drill.answers[i]) === 'empty'
          ? 'Đã xem lời giải'
          : 'Chưa đúng';
    $('#question').innerHTML =
      `<div class="drill-label">${icon(symbols[q.type], 18)} ${labels[q.type]}<span>${step + 1} / ${drill.order.length}</span></div>
      <article><div class="q-top"><div class="question-title"><h2 aria-live="polite">Câu ${S.questionNumber(ex, i)}</h2>${hint}</div>
      <div class="q-actions">${expandButton ? expandButton() : ''}${btn('drill-mark', icon('Flag', 17) + (marked ? 'Đã đánh dấu' : 'Đánh dấu'), 'flag' + (marked ? ' on' : ''), `aria-pressed="${marked}"`)}</div></div>
      ${checked ? `<div class="drill-status ${stats.statuses[i]}" role="status">${icon(stats.statuses[i] === 'correct' ? 'CircleCheckBig' : 'CircleAlert', 17)}${result}</div>` : ''}
      ${problem(q, drill.answers[i], checked ? 'review' : 'practice')}</article>
      <footer class="q-footer">${back}${checked ? btn('drill-retry', icon('RotateCcw', 16) + 'Làm lại câu', 'text') : btn('drill-reveal', icon('Lightbulb', 16) + 'Xem lời giải', 'text')}${next}</footer>`;
    if (hint) updatePartStatus(q, drill.answers[i]);
    if (q.type === 'short' && !checked) shortFeedback(q);
    sidebar(stats);
  }
  function answer(value, part) {
    if (!drill || drill.checked.includes(drill.index) || !$('#question')) return;
    const q = ex.questions[drill.index];
    if (q.type === 'choice' && drill.answers[drill.index] === value) value = null;
    paintAnswer(drill, value, part);
    persist();
    sidebar(S.drillStats(ex, drill));
  }
  function finish() {
    const stats = S.drillStats(ex, drill);
    if (stats.todo.length) return;
    const items = stats.incorrect
      .map((i) => btn('drill-jump', 'Câu ' + S.questionNumber(ex, i), 'partial-link', `data-i="${i}"`))
      .join('');
    modal(
      'Hoàn thành lượt luyện',
      `<p class="lead">${esc(ex.title)}</p><div class="counts"><div><b>${drill.order.length}</b>Đã luyện</div><div><b>${stats.correct.length}</b>Đúng</div><div><b>${stats.incorrect.length}</b>Chưa đúng</div></div>
      ${items ? `<div class="check-partial"><h3>Xem lại câu chưa đúng</h3><div>${items}</div></div>` : '<p>Bạn đã trả lời đúng tất cả các câu trong lượt luyện này.</p>'}
      <p class="note">Lượt luyện không tính vào lịch sử thi.</p>`,
      (drill.notebook
        ? btn('notebook', 'Về sổ câu sai', 'outline')
        : btn('library', 'Về kho đề', 'outline')) +
        (stats.incorrect.length
          ? btn('drill-missed', 'Luyện lại ' + stats.incorrect.length + ' câu', 'primary')
          : drill.notebook
            ? btn('library', 'Kho đề thi', 'primary')
            : btn('drill-new', 'Luyện thêm', 'primary')),
    );
  }
  function jump(i) {
    if (!drill.order.includes(i)) return;
    close();
    drill.index = i;
    persist();
    question();
    if ($('#question').getBoundingClientRect().top < 0) $('#question').scrollIntoView({ block: 'start' });
  }
  function action(a, el) {
    if (a === 'drill-book-begin' && options?.next) {
      launch(options.paper, options.next);
      return;
    }
    if (a === 'drill-resume' && options?.prior) {
      launch(options.paper, options.prior);
      return;
    }
    if (a === 'drill-begin' && options && $('#drill-type')) {
      const { paper, choices, record } = options;
      const group = choices.find((c) => c.key === $('#drill-type').value);
      const order = S.pick(paper, group.ids, Number($('#drill-count').value), $('#drill-shuffle').checked);
      launch(paper, S.begin(paper, order, group.name, record?.idx));
      return;
    }
    if (!drill || !$('.drill-work')) return;
    const i = drill.index;
    switch (a) {
      case 'drill-map':
        modal('Câu luyện tập', map(S.drillStats(ex, drill)), btn('close', 'Đóng', 'outline'), 'map-modal');
        break;
      case 'drill-jump':
        jump(Number(el.dataset.i));
        break;
      case 'drill-mark':
        drill.marks = drill.marks.includes(i) ? drill.marks.filter((v) => v !== i) : [...drill.marks, i];
        persist();
        question();
        break;
      case 'drill-reveal':
        modal(
          'Xem lời giải ngay?',
          '<p>Câu này sẽ được kiểm tra với phần bạn đã trả lời. Bạn có thể làm lại câu sau khi xem lời giải.</p>',
          btn('close', 'Làm tiếp', 'outline') + btn('drill-confirm', 'Xem lời giải', 'primary'),
        );
        break;
      case 'drill-confirm':
      case 'drill-check':
        if (drill.checked.includes(i)) return;
        if (a === 'drill-check' && E.progress(ex.questions[i], drill.answers[i]) !== 'done') {
          notify('Hãy nhập đủ đáp án hợp lệ trước khi kiểm tra.', true);
          $(
            '#question .missing-part [data-part], #question #short, #question .option, #question [data-part]',
          )?.focus();
          return;
        }
        close();
        drill.checked.push(i);
        if (a === 'drill-check' && drill.recordId && E.grade(ex.questions[i], drill.answers[i]).correct)
          recordCorrect(ex, drill.recordId, i);
        persist();
        question();
        $('#question .solution')?.scrollIntoView({ block: 'nearest' });
        break;
      case 'drill-retry':
        drill.answers[i] = null;
        drill.checked = drill.checked.filter((v) => v !== i);
        jump(i);
        break;
      case 'drill-finish':
        finish();
        break;
      case 'drill-new':
        setup(ex);
        break;
      case 'drill-missed':
        {
          const retry = S.begin(ex, S.drillStats(ex, drill).incorrect, 'Câu chưa đúng', drill.recordId);
          if (retry && drill.notebook) retry.notebook = true;
          launch(ex, retry);
        }
        break;
    }
  }
  function move(delta) {
    jump(drill.order[drill.order.indexOf(drill.index) + delta]);
  }
  return { setup, fromBook, render, action, answer, move };
};
