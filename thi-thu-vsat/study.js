// Practice and progress use the same answer checks as a timed paper.
(function () {
  'use strict';
  const E = typeof window === 'undefined' ? require('./engine.js') : window.ExamEngine;

  function words(value) {
    return String(value ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replaceAll('đ', 'd')
      .replace(/v[\s-]*sat/g, 'vsat')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\b0+(?=\d)/g, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }
  // Treat numbers as whole words so looking for 1 won't pull in 17, 18 and 19.
  function matches(query, ...fields) {
    const tokens = words(fields.join(' '));
    return words(query).every((key) =>
      /^\d+$/.test(key) ? tokens.includes(key) : tokens.some((token) => token.includes(key)),
    );
  }
  function summary(ex, attempt) {
    const result = { done: [], partial: [], empty: [], states: [] };
    ex.questions.forEach((q, i) => {
      const state = E.progress(q, attempt.answers[i]);
      result[state].push(i);
      result.states.push(state);
    });
    return result;
  }
  function due(ex, session, now) {
    return Math.max(
      0,
      ex.duration * 60 - (session?.started ? Math.floor((now - session.started) / 1000) : 0),
    );
  }
  function groups(ex, rec) {
    const result = { missed: [], wrong: [], blank: [], flagged: [], all: [] };
    if (ex.ungraded || !rec?.score || rec.examId !== ex.id) return result;
    const marks = new Set(rec.marks);
    ex.questions.forEach((q, i) => {
      result.all.push(i);
      if (marks.has(i)) result.flagged.push(i);
      if (E.grade(q, rec.answers[i]).correct) return;
      result.missed.push(i);
      result[E.progress(q, rec.answers[i]) === 'empty' ? 'blank' : 'wrong'].push(i);
    });
    return result;
  }
  function nextIndex(indices, current) {
    return indices.find((i) => i > current) ?? indices[0];
  }
  function validIndex(ex, index) {
    return Number.isInteger(index) && index >= 0 && index < ex.questions.length;
  }
  function saved(ex, data) {
    if (
      ex.ungraded ||
      !data ||
      data.examId !== ex.id ||
      !Array.isArray(data.order) ||
      !data.order.length ||
      data.order.length > ex.questions.length ||
      !data.order.includes(data.index) ||
      !Array.isArray(data.answers) ||
      !Array.isArray(data.checked) ||
      !Array.isArray(data.marks)
    )
      return null;
    const indices = new Set(data.order);
    if (indices.size !== data.order.length || data.order.some((i) => !validIndex(ex, i))) return null;
    if (
      [data.checked, data.marks].some(
        (arr) => new Set(arr).size !== arr.length || arr.some((i) => !indices.has(i)),
      )
    )
      return null;
    return data;
  }
  function pick(ex, indices, limit, shuffle, random = Math.random) {
    if (ex.ungraded) return [];
    const order = [...new Set(indices.filter((i) => validIndex(ex, i)))];
    if (shuffle) {
      for (let i = order.length - 1; i > 0; --i) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    return Number.isInteger(limit) && limit > 0 ? order.slice(0, limit) : order;
  }
  function begin(ex, order, name, recordId = null) {
    const data = {
      examId: ex.id,
      name,
      order: [...order],
      recordId,
      index: order[0],
      answers: [],
      checked: [],
      marks: [],
    };
    return saved(ex, data);
  }
  function drillStats(ex, drill) {
    const checked = new Set(drill.checked);
    const stats = { correct: [], incorrect: [], todo: [], statuses: {}, next: null };
    for (const i of drill.order) {
      const status = !checked.has(i)
        ? 'todo'
        : E.grade(ex.questions[i], drill.answers[i]).correct
          ? 'correct'
          : 'incorrect';
      stats[status].push(i);
      stats.statuses[i] = status;
    }
    const position = drill.order.indexOf(drill.index);
    stats.next = drill.order.slice(position + 1).find((i) => !checked.has(i)) ?? stats.todo[0] ?? null;
    return stats;
  }
  // Only the most recent graded attempt for each available paper contributes.
  // A newer sitting starts a fresh notebook for that paper, without modifying exam scores.
  function mistakes(exams, attempts, read = () => null) {
    const papers = new Map(exams.filter((ex) => !ex.ungraded).map((ex) => [ex.id, ex]));
    const seen = new Set(),
      result = [];
    for (const rec of [...attempts].sort((a, b) => b.finished - a.finished)) {
      if (
        !rec.score ||
        !rec.idx ||
        seen.has(rec.examId) ||
        !papers.has(rec.examId) ||
        !Array.isArray(rec.answers)
      )
        continue;
      seen.add(rec.examId);
      const ex = papers.get(rec.examId),
        miss = groups(ex, rec);
      if (!miss.missed.length) continue;
      const saved = read('corrections.' + ex.id);
      const solved = new Set(
        saved?.recordId === rec.idx && Array.isArray(saved.correct) ? saved.correct : [],
      );
      const blank = new Set(miss.blank),
        flags = new Set(miss.flagged);
      const items = miss.missed.map((i) => ({
        i,
        type: ex.questions[i].type,
        blank: blank.has(i),
        flagged: flags.has(i),
        solved: solved.has(i),
      }));
      result.push({ ex, rec, items });
    }
    return result;
  }
  function filterMistakes(books, mode = 'todo', type = 'all', paper = '') {
    const keep = (q) =>
      mode === 'solved'
        ? q.solved
        : !q.solved &&
          (mode === 'todo' ||
            (mode === 'blank' && q.blank) ||
            (mode === 'wrong' && !q.blank) ||
            (mode === 'flagged' && q.flagged));
    return books
      .filter((b) => !paper || paper === b.ex.id)
      .map((book) => ({
        ...book,
        items: book.items.filter((q) => (type === 'all' || q.type === type) && keep(q)),
      }))
      .filter((b) => b.items.length);
  }
  function totals(attempts) {
    const graded = attempts.filter((r) => r.score && Number.isFinite(r.score.points));
    const points = graded.map((r) => r.score.points);
    return {
      graded: graded.length,
      average: points.length ? points.reduce((sum, p) => sum + p, 0) / points.length : null,
      best: points.length ? Math.max(...points) : null,
      recent: graded.slice(0, 10).reverse(),
    };
  }
  function questionNumber(ex, index) {
    return ex.questions[index].number ?? index + 1;
  }
  const api = {
    questionNumber,
    matches,
    summary,
    due,
    groups,
    nextIndex,
    saved,
    pick,
    begin,
    drillStats,
    totals,
    mistakes,
    filterMistakes,
  };
  if (typeof window !== 'undefined') window.ExamStudy = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})();
