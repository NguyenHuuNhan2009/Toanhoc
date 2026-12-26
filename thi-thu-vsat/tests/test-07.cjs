const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const E = require('../engine.js');
const ctx = vm.createContext({ window: {} });
for (const name of ['de-07.js', 'figures.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), ctx);
}
const source = JSON.stringify(ctx.window.VSAT_07);
const exam = E.parseFileText(source, '07.json');
const Q = (number) => exam.questions[number - 1];
const responses = [
  ...['ĐĐSS', 'SĐSS', 'ĐĐĐS', 'ĐĐSĐ', 'SĐSS', 'SSĐS', 'ĐĐSS', 'ĐSĐS', 'SĐSĐ'].map(
    (row) => Array.from(row, (s) => s === 'Đ'),
  ),
  ...'ADDBBA',
  ...['ABCD', 'EBD', 'BDFC', 'CAFE', 'DACE'].map((row) => [...row]),
  '38', '4', '5.590', '0,250', '1.47',
];

test('Đề 07 has four sections, complete explanations, safe illustrations and no contact details', () => {
  assert.equal(exam.id, 'toan-07');
  assert.equal(exam.source, 'PEDA EDU');
  assert.equal(exam.duration, 90);
  assert.equal(exam.questions.length, 25);
  assert.doesNotMatch(source, /(?:\d[ .-]?){9,}|hotline|https?:|@|data:image|\.pdf|\\Downloads/i);
  assert.deepEqual(exam.questions.map(q => q.type), [
    ...Array(9).fill('tf'), ...Array(6).fill('choice'), ...Array(5).fill('match'), ...Array(5).fill('short'),
  ]);
  assert.ok(exam.questions.every(q => q.explanation?.length > 45));
  assert.deepEqual(exam.questions.slice(15,20).map(q => [q.items.length, q.options.length]),
    [[4,6],[3,5],[4,6],[4,6],[4,5]]);
  for (const i of [2, 9, 16, 23, 25]) {
    const diagram = ctx.window.EXAM_FIGURES[Q(i).figure];
    assert.match(diagram, /^<svg /);
    assert.doesNotMatch(diagram, /<image|<script|href=|onload=/i);
    assert.ok(Q(i).imageAlt);
  }
  for (const i of [4, 13, 14, 15]) assert.ok(Q(i).table.length > 2);
  assert.throws(() => E.normalizeExam({...exam, questions: [{...Q(2), figure:'not-a-figure'}]}), /hình minh họa/);
  assert.throws(() => E.normalizeExam({...exam, questions: [{...Q(4), table:[['a'],['b','c']]}]}), /cùng số cột/);
});

test('Full score and the three-part matching question in Đề 07', () => {
  assert.deepEqual(E.score(exam, responses), {points:150, max:150, correct:25, wrong:0, empty:0});
  const partial = responses.slice();
  partial[16] = ['E', null, 'D'];
  assert.deepEqual(E.missingParts(Q(17), partial[16]), [1]);
  assert.equal(E.progress(Q(17), partial[16]), 'partial');
  assert.equal(E.score(exam, partial).points, 148);
  assert.deepEqual(E.score(exam, []), {points:0, max:150, correct:0, wrong:0, empty:25});
  partial[16] = responses[16];
  partial[24] = '2,72';
  assert.equal(E.score(exam, partial).points, 144);
});

test('Check calculations for the data tables, motion, probabilities and short answers', () => {
  const rows = Q(4).table.slice(1).map(row => row.slice(1).map(Number));
  const [[m, u], [f, v]] = rows;
  const total = m+u+f+v;
  assert.equal(total, 900);
  assert.deepEqual([(m+u)/total===5/9, (m+f)/total===2/3, v/(v+f)===7*u/(u+m), f/(m+f)===7/30], Q(4).answer);
  const samples = Q(13).table.slice(1).map(row=>Number(row[1]));
  const n = samples.reduce((a,b)=>a+b, 0);
  assert.equal(n,32);
  assert.equal(Math.round(10+(n/4-samples[0])*10/samples[1]),14);
  assert.equal(((samples[2]+samples[3])/n).toFixed(2), '0.59');
  assert.equal(Q(14).options[1], '$0{,}59$');
  assert.equal(Q(17).options[4], '$\\sqrt3$');
  const pairs = [0,0,0,0];
  const marbles = [...'rrrrbbbwww'];
  for(const [i,a] of marbles.entries()) for(const b of marbles.slice(i+1)) {
    pairs[0] += (a===b && b==='r');
    pairs[1] += ([a,b].includes('r') && [a,b].includes('b'));
    pairs[2] += (a!=='w' && b!=='w');
    pairs[3] += (a==='w' || b==='w');
  }
  assert.deepEqual(pairs.map(x=>x/3), [2,4,7,8]);
  const a = Math.log(5) / Math.log(27), b = Math.log(7) / Math.log(8), c = Math.log2(3);
  assert.ok(Math.abs((3*b+3*a*c)/(1+c)-Math.log(35)/Math.log(6)) < 1e-12);
  const L = Math.pow(Math.pow(4,2/3)+Math.pow(0.5,2/3),1.5);
  const d = 0.4*0.01, p = d/(d+0.6*0.02);
  // Numerically integrate cross-sections of the core using the smaller of the two radii.
  let V = 0, distance = 0;
  const steps = 10000;
  for (let i=0; i<steps; i++) {
    const x = (i+0.5)/steps;
    V += 2*Math.PI*Math.min(1-x*x,0.25)/steps;
    const t = x*5;
    distance += (3*t-0.3*t*t)*5/steps;
  }
  assert.equal(distance.toFixed(1), '25.0');
  [3*10-2*(-4),3+1,L.toFixed(2),p.toFixed(2),V.toFixed(2)].forEach((val,i)=>{
    assert.ok(E.grade(Q(21+i),String(val)).correct);
  });
});
