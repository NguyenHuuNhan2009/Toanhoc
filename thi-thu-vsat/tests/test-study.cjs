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
