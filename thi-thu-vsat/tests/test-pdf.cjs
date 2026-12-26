const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const { normalizeExam, score } = require(path.join(root, 'engine.js'));
const { template, build } = require(path.join(root, 'pdf-key.js'));
const parse = (key) => normalizeExam(build('Đề PDF', 90, key));

test('Template produces a four-part exam that can be scored without the PDF', () => {
  const exam = parse(template);
  const [tf, choice, match, short] = exam.questions;
  assert.equal(exam.title, 'Đề PDF');
  assert.equal(exam.subject, 'Toán');
  assert.equal(exam.duration, 90);
  assert.deepEqual(
    exam.questions.map((q) => q.type),
    ['tf', 'choice', 'match', 'short'],
  );
  exam.questions.forEach((q, i) => assert.ok(q.prompt.includes('câu ' + (i + 1) + ' trong đề PDF')));
  assert.deepEqual(tf.answer, [true, false, true, false]);
  assert.equal(tf.items[1], 'Mệnh đề 2');
  assert.equal(choice.options[3], 'Phương án D');
  assert.equal(choice.options.length, 4);
  assert.equal(match.items[0], 'Ý 1');
  assert.equal(match.options.length, 5);
  assert.equal(match.options[4], 'Phương án E');
  assert.equal(short.answer, '2,5');
  const responses = [[true, false, true, false], 'B', ['A', 'C', 'B', 'D'], '2.5'];
  assert.deepEqual(score(exam, responses), { points: 150, max: 150, correct: 4, wrong: 0, empty: 0 });
});

test('Supports compact and separated keys, Vietnamese words, CRLF and blank rows', () => {
  const baseline = parse(template);
  for (const key of [
    '1. ĐSĐS\n2. b\n3. acbd\n4. 2,5',
    '1: D S D S\n2: B\n3: A C B D\n4: 2,5',
    '\ufeffCâu 01) Đúng, Sai, đúng, sai\r\n\r\nCâu 2: B\r\n3) A-C-B-D\r\n4\t2,5\r\n',
    'Cau 1. d/s/d/s\n2 B\n3. A, C, B, D\n4. 2,5',
  ])
    assert.deepEqual(parse(key.normalize('NFD')), baseline);
});

test('Preserves signs and decimal precision, handles a single D and multiple D flags', () => {
  const exam = parse('1: -2,5\n2: −000.50\n3. +2\n4. 0\n5: D\n6: DDDD\n7: A C F\n8. ,75');
  assert.deepEqual(
    exam.questions.map((q) => q.answer),
    ['-2,5', '−000.50', '+2', '0', 'D', [true, true, true, true], ['A', 'C', 'F'], ',75'],
  );
  assert.equal(exam.questions[6].options.length, 6);
  assert.equal(
    score(exam, ['-2.500', '-0,5', 2, 0, 'D', [true, true, true, true], ['A', 'C', 'F'], '.75']).points,
    150,
  );
});

test('Reports missing numbers, skipped questions, duplicates and invalid answers in Vietnamese', () => {
  for (const [key, pattern] of [
    ['  ', /nhập đáp án/],
    ['B', /Dòng 1 thiếu số câu/],
    ['2. B', /cần là câu 1/],
    ['1. A\n3. D', /Dòng 2 cần là câu 2/],
    ['1. A\n\n1. D', /Dòng 3 cần là câu 2/],
    ['1:', /Câu 1 chưa có đáp án/],
    ['1. Đ S A S', /Câu 1 có đáp án không hợp lệ/],
    ['1. A\n2. 2,3.5', /Câu 2 có đáp án không hợp lệ/],
    ['1. Z', /không hợp lệ/],
  ])
    assert.throws(() => parse(key), pattern);
});

test('Browser global works as a standalone classic script for a full-size key', () => {
  const ctx = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(path.join(root, 'pdf-key.js'), 'utf8'), ctx);
  const api = ctx.window.PdfKey;
  assert.equal(api.template, template);
  const key = Array.from(
    { length: 25 },
    (_, i) => i + 1 + '. ' + (i < 9 ? 'ĐĐSS' : i < 15 ? 'B' : i < 20 ? 'EACB' : '-0,75'),
  ).join('\n');
  const exam = normalizeExam(api.build('Đề Toán', '90', key));
  assert.equal(exam.questions.length, 25);
  assert.equal(
    score(
      exam,
      exam.questions.map((q) => q.answer),
    ).points,
    150,
  );
});

test('Blank sheets stay ungraded until a complete matching key is supplied', () => {
  const { blank, addKey } = require(path.join(root, 'pdf-key.js'));
  const counts = { tf: 1, choice: 1, match: 1, short: 1 };
  const sheet = normalizeExam(blank('Đề học thử', 20, counts));
  assert.equal(score(sheet), null);
  assert.ok(sheet.questions.every((q) => !('answer' in q)));
  assert.throws(() => addKey(sheet, '1. A'), /4 câu/);
  assert.throws(() => addKey(sheet, '1. B\n2. A\n3. A C B D\n4. -2'), /không khớp/);
  const marked = normalizeExam(addKey(sheet, template));
  assert.equal(score(marked, [[true, false, true, false], 'B', ['A', 'C', 'B', 'D'], '2.50']).points, 150);
  assert.throws(() => blank('Kiểm tra', 10, { ...counts, tf: -2 }), /không âm/);
});
