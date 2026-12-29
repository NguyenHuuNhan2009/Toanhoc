const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const { template, normalizeExam, parseFileText, progress, missingParts, grade, score } = require(
  path.join(root, 'engine.js'),
);
const demo = parseFileText(template, 'demo.txt');
const [tf, choice, match, short] = demo.questions;

test('The template works with Windows line endings, BOM, and decomposed Vietnamese accents', () => {
  const imported = parseFileText(
    '\ufeff' + template.normalize('NFD').replaceAll('\n', '\r\n'),
    'Đề toán.txt',
  );
  assert.deepEqual(imported, demo);
  assert.equal(imported.duration, 15);
  assert.equal(imported.subject, 'Toán');
  assert.deepEqual(
    imported.questions.map((q) => q.type),
    ['tf', 'choice', 'match', 'short'],
  );
  assert.deepEqual(tf.answer, [true, false, true, false]);
  assert.equal(choice.answer, 'B');
  assert.deepEqual(match.answer, ['B', 'C', 'A', 'E']);
  assert.equal(short.answer, '2,5');
  assert.equal(match.items[0], '$\\sqrt{25}$');
  assert.deepEqual(parseFileText(JSON.stringify(imported), 'de.json'), imported);
});

test('Plain text supports inferred types and keys, context, and multiline fields', () => {
  const withoutLabels = template
    .replace(/\[.*?\]/g, '')
    .replace('Đ, S, Đ, S', 'ĐSĐS')
    .replace('B, C, A, E', 'bcAE');
  assert.deepEqual(parseFileText(withoutLabels), demo);
  const one = parseFileText(
    'Cau 1.\nNgu lieu: Hop but\nDe bai: Dem\nso but.\nDap an: 2\nLoi giai: A\nB',
    'de-1.txt',
  );
  assert.equal(one.title, 'de-1');
  assert.equal(one.duration, 90);
  assert.deepEqual(one.questions[0], {
    type: 'short',
    context: 'Hop but',
    prompt: 'Dem\nso but.',
    answer: '2',
    explanation: 'A\nB',
  });
});

test('Progress distinguishes false from empty slots, including null values after saving', () => {
  assert.equal(progress(tf, [null, false]), 'partial');
  assert.equal(progress(tf, [false, false, false, false]), 'done');
  assert.equal(progress(tf, [, , ,]), 'empty');
  assert.equal(progress(match, [null, undefined, '']), 'empty');
  assert.equal(progress(match, [null, 'C', 'A']), 'partial');
  assert.equal(progress(match, match.answer), 'done');
  assert.equal(progress(choice, 'A'), 'done');
  assert.equal(progress(choice, null), 'empty');
  assert.equal(progress(short, ' \n '), 'empty');
  assert.equal(progress(short, '-'), 'partial');
  assert.equal(progress(short, 0), 'done');
});

test('Locate each missing statement or pair independently of the answer key', () => {
  assert.deepEqual(missingParts(tf), [0, 1, 2, 3]);
  assert.deepEqual(missingParts(tf, [false, , true, null]), [1, 3]);
  assert.deepEqual(missingParts(match, ['B', 'Z', 'A', '']), [1, 3]);
  assert.deepEqual(missingParts({ ...match, answer: undefined }, ['b', 'C', null, 'A']), [2]);
  assert.deepEqual(missingParts({ ...tf, items: ['a', 'b'] }, [false, true, null]), []);
  assert.deepEqual(missingParts(short, '-'), []);
});

test('Subscores and per-question totals treat unattempted subitems as missing', () => {
  assert.deepEqual(grade(tf, [true, false, , true]), {
    earned: 2,
    possible: 4,
    correct: false,
    parts: [true, true, false, false],
  });
  assert.deepEqual(grade(match, ['b', 'A', 'A', 'E']), {
    earned: 3,
    possible: 4,
    correct: false,
    parts: [true, false, true, true],
  });
  assert.deepEqual(grade(choice, 'B'), { earned: 1, possible: 1, correct: true, parts: [true] });
  assert.deepEqual(score(demo), { points: 0, max: 150, correct: 0, wrong: 0, empty: 4 });
  assert.deepEqual(score(demo, [[true, false, null, true], 'B', ['B', 'A', 'A', 'E'], '']), {
    points: 84.38,
    max: 150,
    correct: 1,
    wrong: 2,
    empty: 1,
  });
  assert.deepEqual(score(demo, [tf.answer, choice.answer, match.answer, '2.500']), {
    points: 150,
    max: 150,
    correct: 4,
    wrong: 0,
    empty: 0,
  });
});

test('Numeric grading handles decimal separators, signs, precision and zero without blank coercion', () => {
  for (const value of ['+2.50', ' 02,500 ', 2.5]) assert.equal(grade(short, value).correct, true);
  for (const value of [null, undefined, '', '2,50.0', '2.5.0', '2 5', '2.50000000000000001', '25e-1']) {
    assert.equal(grade(short, value).correct, false);
  }
  assert.equal(grade({ ...short, answer: '−0,75' }, '-.75').correct, true);
  assert.equal(grade({ ...short, answer: '0' }, '').correct, false);
  assert.equal(grade({ ...short, answer: 0 }, '-0.000').correct, true);
  assert.equal(grade({ ...short, answer: '1' }, '1.').correct, true);
});

test('Invalid imports fail before creating an exam and report Vietnamese diagnostics', () => {
  const badQuestion = (changes, re, base = choice) => {
    assert.throws(() => normalizeExam({ ...demo, questions: [{ ...base, ...changes }] }), re);
  };
  assert.throws(() => parseFileText(''), /trống/);
  assert.throws(() => parseFileText('{foo}', 'test.json'), /JSON sai cú pháp/);
  assert.throws(() => parseFileText('Câu 1. Tính 2'), /Thiếu dòng/);
  assert.throws(() => parseFileText('Câu 3. Tính 2'), /Dòng 1/);
  assert.throws(() => normalizeExam({ ...demo, questions: [] }), /ít nhất/);
  for (const duration of [null, false, 0, Infinity, -5, 'a', 2.5]) {
    assert.throws(() => normalizeExam({ ...demo, duration }), /Thời gian/);
  }
  badQuestion({ answer: 'F' }, /Câu 1.*đến D/);
  badQuestion({ answer: [] }, /Câu 1.*đủ 4/, tf);
  badQuestion({ answer: ['Đ', 'S', null, 'S'] }, /Câu 1.*Đ hoặc S/, tf);
  badQuestion({ answer: ['B', 'C', 'A', 'Z'] }, /Câu 1.*đến E/, match);
  badQuestion({ options: [, 'B'] }, /Phương án A/);
  badQuestion({ answer: false }, /phải là một số/, short);
  badQuestion({ type: 'unsupported' }, /Dạng câu hỏi/);
  badQuestion({ image: 'https://invalid.example/a.png' }, /base64/);
  badQuestion({ image: 'data:image/svg+xml;base64,QUJD' }, /base64/);
});

test('Classic scripts publish the grader and encrypted payload only', () => {
  const ctx = vm.createContext({window:{}});
  for (const name of ['engine.js','data.js','figures.js',...['01','02','07','11','17','18','19','31','32'].map(id=>'de-'+id+'.js')])
    vm.runInContext(fs.readFileSync(path.join(root, name), 'utf8'), ctx);
  assert.equal(ctx.window.ExamEngine.template, template);
  assert.equal(ctx.window.SAMPLE_EXAM, undefined);
  const vault = ctx.window.ExamVault;
  assert.equal(vault.publicKey.crv, 'P-256');
  assert.equal(vault.publicKey.d, undefined);
  assert.equal(Object.keys(vault.parts).length,11);
  for(const [id,encoded] of Object.entries(vault.parts)) {
    const parts=encoded.split('.');
    assert.equal(parts.length,5);
    const header=JSON.parse(Buffer.from(parts[0],'base64url'));
    assert.deepEqual(header,{alg:'dir',enc:'A256GCM',typ:'thithu-'+id,kid:vault.site});
    assert.ok(parts[3].length>100);
  }
});
