const { test } = require('node:test');
const assert = require('node:assert/strict');
const S = require('../study.js'),
  E = require('../engine.js');
const ex = { ...E.parseFileText(E.template), id: 'practice' };
test('Search ignores diacritics and leading zeroes but matches whole paper numbers', () => {
  assert.ok(S.matches('de 1 le hoang', 'Đề 01', 'Lê Hoàng'));
  assert.ok(S.matches('vsat', 'V-SAT · đề Toán'));
  assert.ok(!S.matches('1', 'Đề 17'));
});
test('Timed, incomplete, flagged, missed and blank question sets remain distinct', () => {
  const rec = {
    examId: ex.id,
    answers: [[true, false], 'B', null, '0'],
    marks: [0, 1],
    score: { points: 54 },
  };
  assert.deepEqual(S.summary(ex, rec).partial, [0]);
  assert.deepEqual(S.groups(ex, rec), {
    all: [0, 1, 2, 3],
    wrong: [0, 3],
    blank: [2],
    missed: [0, 2, 3],
    flagged: [0, 1],
  });
  assert.deepEqual(S.groups({ ...ex, ungraded: true }, rec).all, []);
  assert.equal(S.nextIndex([0, 1], 1), 0);
  assert.equal(S.due(ex, { started: 1000 }, 61000), 840);
  assert.equal(S.due(ex, { started: 1000 }, 910000), 0);
  assert.equal(S.due(ex, null, 910000), 900);
});
test('Practice keeps original numbers, validates saved state and retries only missed questions', () => {
  const picked = S.pick(ex, [1, -1, 1, 2, 0, 3, 8], 3, false);
  assert.deepEqual(picked, [1, 2, 0]);
  assert.deepEqual(
    S.pick(ex, [0, 1, 2], 2, true, () => 0),
    [1, 2],
  );
  assert.deepEqual(S.pick({ ...ex, ungraded: true }, [0, 1]), []);
  const d = S.begin(ex, picked, 'Luyện thử');
  d.answers[1] = 'B';
  d.checked.push(1, 0);
  const r = S.drillStats(ex, d);
  assert.deepEqual(r.correct, [1]);
  assert.deepEqual(r.incorrect, [0]);
  assert.deepEqual(r.todo, [2]);
  assert.equal(r.next, 2);
  assert.ok(S.saved(ex, JSON.parse(JSON.stringify(d))));
  for (const patch of [
    { order: [1, 1] },
    { marks: [9] },
    { checked: [1, 1] },
    { index: 3 },
    { examId: 'other' },
  ])
    assert.equal(S.saved(ex, { ...d, ...patch }), null);
});
test('Only scored attempts count in the average and best score', () => {
  const rows = [{ score: { points: 120 } }, { score: null }, { score: { points: 0 } }];
  assert.deepEqual(S.totals(rows), { average: 60, best: 120, graded: 2, recent: [rows[2], rows[0]] });
});
test('The notebook uses the latest graded attempt, excludes removed papers and starts over on a new sitting', () => {
  const first = { examId: ex.id, idx: 'first', score: { points: 0 }, finished: 1, answers: [], marks: [] };
  const latest = {
    ...first,
    idx: 'latest',
    finished: 2,
    answers: [[false, null], 'B', null, '0'],
    marks: [0, 1],
  };
  const removed = { ...first, idx: 'gone', examId: 'gone' };
  const awaiting = { ...first, idx: 'no-key', finished: 3, score: null };
  const book = S.mistakes([ex], [first, removed, latest, awaiting], () => ({
    recordId: 'first',
    correct: [0, 2, 3],
  }));
  assert.equal(book.length, 1);
  assert.equal(book[0].rec.idx, 'latest');
  assert.deepEqual(
    book[0].items.map((r) => r.i),
    [0, 2, 3],
  );
  assert.equal(S.filterMistakes(book, 'solved').length, 0);
  assert.deepEqual(
    S.filterMistakes(book, 'blank')[0].items.map((q) => q.i),
    [2],
  );
  assert.deepEqual(
    S.filterMistakes(book, 'flagged')[0].items.map((q) => q.i),
    [0],
  );
  const revised = S.mistakes([ex], [latest], () => ({ recordId: 'latest', correct: [0, 0, 2, 30] }));
  assert.deepEqual(
    S.filterMistakes(revised, 'todo')[0].items.map((q) => q.i),
    [3],
  );
  assert.deepEqual(
    S.filterMistakes(revised, 'solved', 'match', ex.id)[0].items.map((q) => q.i),
    [2],
  );
  assert.equal(S.filterMistakes(revised, 'wrong', 'tf').length, 0);
  assert.equal(S.filterMistakes(revised, 'todo', 'short', 'another').length, 0);
  const perfect = { ...latest, answers: ex.questions.map((q) => q.answer), idx: 'perfect', finished: 4 };
  assert.equal(S.mistakes([ex], [first, perfect, latest]).length, 0);
  assert.equal(S.mistakes([{ ...ex, ungraded: true }], [first]).length, 0);
});
