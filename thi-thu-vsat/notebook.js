'use strict';
// Notebook attempts and completed corrections are isolated from ordinary practice and timed answers.
window.createExamNotebook = ({
  exams,
  getPast,
  read,
  save,
  btn,
  esc,
  icon,
  labels,
  symbols,
  timeOf,
  practice,
  review,
}) => {
  const S = window.ExamStudy,
    E = window.ExamEngine,
    $ = (s) => document.querySelector(s);
  const modes = {
    todo: 'Cần ôn',
    wrong: 'Chưa đúng hết',
    blank: 'Bỏ trống',
    flagged: 'Đánh dấu',
    solved: 'Đã sửa đúng',
  };
  let mode = 'todo',
    type = 'all',
    paper = '',
    books = [],
    filtered = [];
  const data = () => S.mistakes(exams, getPast(), read);
  function recordCorrect(ex, recordId, index) {
    if (!recordId) return;
    const latest = getPast().find((row) => row.examId === ex.id && row.score);
    if (
      latest?.idx !== recordId ||
      !ex.questions[index] ||
      E.grade(ex.questions[index], latest.answers[index]).correct
    )
      return;
    const key = 'corrections.' + ex.id,
      previous = read(key);
    const solved = new Set(
      previous?.recordId === recordId && Array.isArray(previous.correct) ? previous.correct : [],
    );
    solved.add(index);
    save(key, { recordId, correct: [...solved] });
  }
  function shortcut() {
    const count = data().reduce((sum, b) => sum + b.items.filter((q) => !q.solved).length, 0);
    return btn(
      'notebook',
      icon('BookMarked', 17) + 'Sổ câu sai' + (count ? ` <span>${count}</span>` : ''),
      'notebook-link',
      `aria-label="Sổ câu sai, ${count} câu cần ôn"`,
    );
  }
  function render() {
    books = data();
    if (!books.some((b) => b.ex.id === paper)) paper = '';
    const all = books.flatMap((b) => b.items);
    const solved = all.filter((i) => i.solved).length;
    const total = all.length;
    const options = Object.entries(labels)
      .map(([k, label]) => `<option value="${k}">${esc(label)}</option>`)
      .join('');
    const papers = books.map((b) => `<option value="${esc(b.ex.id)}">${esc(b.ex.title)}</option>`).join('');
    const stats = total
      ? `<section class="book-summary panel" aria-label="Tiến độ sửa bài">
      <div class="book-emblem">${icon('BookMarked', 30)}</div>
      <div class="book-progress"><h2>${solved === total ? 'Đã sửa đúng tất cả các câu' : `Còn ${total - solved} câu cần ôn`}</h2><p>Đã sửa đúng ${solved}/${total} câu trong ${books.length} đề</p>
      <div class="progress" role="progressbar" aria-label="Số câu đã sửa đúng" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${solved}"><div style="width:${(solved / total) * 100}%"></div></div></div>
      <div class="book-stats">${Object.entries(labels)
        .map(([key, label]) => {
          const group = all.filter((q) => q.type === key),
            left = group.filter((q) => !q.solved).length;
          return group.length
            ? btn(
                'book-type',
                icon(symbols[key], 17) + `<span>${esc(label)}</span><b>${left}</b>`,
                '',
                `data-type="${key}" title="${esc(label)} · ${left} câu cần ôn"`,
              )
            : '';
        })
        .join('')}</div></section>
      <div class="book-tools"><div class="shelf-tabs" id="book-modes" role="group" aria-label="Lọc câu cần ôn"></div>
      <div class="book-selects">
        <label class="shelf-sort">${icon('ListFilter', 16)}<select id="book-type" aria-label="Lọc theo dạng câu"><option value="all">Tất cả dạng</option>${options}</select>${icon('ChevronDown', 15)}</label>
        <label class="shelf-sort">${icon('FileText', 16)}<select id="book-paper" aria-label="Lọc theo đề"><option value="">Tất cả đề</option>${papers}</select>${icon('ChevronDown', 15)}</label>
      </div></div><p id="book-count" role="status"></p><div id="book-list"></div>`
      : `<div class="panel empty-state"><div class="feature-icon">${icon('BookOpenCheck', 26)}</div><h2>Chưa có câu nào cần ôn</h2><p>Câu sai, câu làm dở và câu bỏ trống sẽ xuất hiện ở đây sau khi bạn nộp bài có đáp án.</p>${btn('library', 'Chọn đề thi' + icon('ArrowRight', 17), 'primary')}</div>`;
    $('#main').innerHTML = `<section class="collection shelf notebook" aria-labelledby="book-title">
      <div class="shelf-heading"><div><h1 id="book-title">Sổ câu sai</h1><p>Tổng hợp lần nộp gần nhất đã chấm của mỗi đề trên trình duyệt này.</p></div>${btn('library', icon('LibraryBig', 17) + 'Kho đề thi', 'outline')}</div>
      ${stats}<p class="shelf-note">${icon('Info', 16)}Làm đúng rồi bấm Kiểm tra để ghi nhận. Xem lời giải không thay đổi điểm thi hay tiến độ sửa bài.</p>
    </section>`;
    if (!total) return;
    $('#book-type').value = type;
    $('#book-paper').value = paper;
    $('#book-type').onchange = (e) => {
      type = e.target.value;
      list();
    };
    $('#book-paper').onchange = (e) => {
      paper = e.target.value;
      list();
    };
    list();
  }
  function list() {
    const narrow = (key) => S.filterMistakes(books, key, type, paper);
    filtered = narrow(mode);
    for (const el of document.querySelectorAll('.book-stats button'))
      el.setAttribute('aria-pressed', String(el.dataset.type === type));
    $('#book-modes').innerHTML = Object.entries(modes)
      .map(([key, label]) => {
        const count = narrow(key).reduce((sum, b) => sum + b.items.length, 0);
        return btn(
          'book-mode',
          label + ` <span>${count}</span>`,
          '',
          `data-mode="${key}" aria-pressed="${key === mode}"`,
        );
      })
      .join('');
    const count = filtered.reduce((n, b) => n + b.items.length, 0);
    $('#book-count').textContent = `${count} câu · ${filtered.length} đề`;
    const allDone = books.every((b) => b.items.every((q) => q.solved));
    const heading =
      allDone && mode === 'todo' ? 'Bạn đã sửa đúng tất cả các câu' : 'Không có câu phù hợp với bộ lọc';
    $('#book-list').innerHTML =
      filtered.map(card).join('') ||
      `<div class="panel empty-state"><div class="feature-icon">${icon(allDone ? 'Trophy' : 'FileSearch', 24)}</div><h2>${heading}</h2>${btn('book-reset', allDone ? 'Xem câu đã sửa đúng' : 'Xóa bộ lọc', 'outline')}</div>`;
  }
  function card({ ex, rec, items }, j) {
    const prior = S.saved(ex, read('book-session.' + ex.id));
    const resume = prior?.recordId === rec.idx && prior.checked.length < prior.order.length;
    const blank = items.filter((q) => q.blank).length;
    const tags = items
      .map((q) => {
        const status = q.solved ? 'Đã sửa đúng' : q.blank ? 'Bỏ trống' : 'Chưa đúng hết';
        const title = `Câu ${S.questionNumber(ex, q.i)} · ${labels[q.type]} · ${status}${q.flagged ? ' · Đã đánh dấu' : ''}`;
        return btn(
          'book-review',
          `${S.questionNumber(ex, q.i)}${q.flagged ? icon('Flag', 10) : ''}`,
          'book-num ' + (q.solved ? 'solved' : q.blank ? 'blank' : 'wrong'),
          `title="${title}" aria-label="Xem lại ${title}" data-book="${j}" data-i="${q.i}"`,
        );
      })
      .join('');
    const actions = btn(
      'book-start',
      icon('NotebookPen', 16) + `Luyện ${items.length} câu`,
      'primary',
      `data-book="${j}"`,
    );
    return `<article class="book-card panel"><div class="book-info"><div><h2>${esc(ex.title)}</h2><p>${timeOf(rec.finished)} · ${mode === 'solved' ? items.length + ' câu đã sửa đúng' : [items.length - blank ? items.length - blank + ' câu chưa đúng hết' : '', blank ? blank + ' câu bỏ trống' : ''].filter(Boolean).join(' · ')}</p></div>
      <div class="book-actions">${resume ? btn('book-resume', 'Luyện tiếp ' + prior.checked.length + '/' + prior.order.length, 'outline', `data-book="${j}"`) : ''}${actions}</div></div>
      <div class="book-nums">${tags}</div><div class="book-key"><span>Chọn số câu để xem bài đã nộp</span>
      ${mode === 'solved' ? '' : `<span><i></i>Chưa đúng hết</span><span><i class="blank"></i>Bỏ trống</span>`}</div></article>`;
  }
  function action(a, el) {
    if (a === 'book-mode' && Object.hasOwn(modes, el.dataset.mode)) {
      mode = el.dataset.mode;
      list();
      $('#book-modes [aria-pressed=true]')?.focus({ preventScroll: true });
      return;
    }
    if (a === 'book-reset' || a === 'book-type') {
      const key = el.dataset.type;
      type = key && Object.hasOwn(labels, key) && type !== key ? key : 'all';
      paper = '';
      mode = books.every((b) => b.items.every((q) => q.solved)) ? 'solved' : 'todo';
      $('#book-type').value = type;
      $('#book-paper').value = '';
      list();
      return;
    }
    const item = filtered[Number(el.dataset.book)];
    if (!item) return;
    const { ex, rec, items } = item,
      indices = items.map((q) => q.i);
    if (a === 'book-review' && indices.includes(Number(el.dataset.i))) review(ex, rec, Number(el.dataset.i));
    if (a === 'book-start' || a === 'book-resume') practice.fromBook(ex, rec, indices, a === 'book-resume');
  }
  return { render, action, recordCorrect, shortcut };
};
