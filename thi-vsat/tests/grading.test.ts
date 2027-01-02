// Kiểm thử bộ chấm điểm với đáp án đã biết.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeAll, gradeQuestion, parseNumber, shortAnswerMatches } from '../server/services/grading.ts';
import { roundScore } from '../server/lib/util.ts';
import { DEFAULT_SHORT_RULE, type QuestionOptions } from '../shared/types.ts';

const mcOpts: QuestionOptions = { kind: 'single_choice', choices: ['A', 'B', 'C', 'D'].map((key) => ({ key, content: key })) };
const tfOpts: QuestionOptions = { kind: 'true_false', statements: ['a', 'b', 'c', 'd'].map((key) => ({ key, content: key })) };
const matchOpts: QuestionOptions = {
    kind: 'matching',
    leftTitle: 'A',
    rightTitle: 'B',
    left: ['1', '2', '3'].map((key) => ({ key, content: key })),
    right: ['a', 'b', 'c', 'd'].map((key) => ({ key, content: key }))
};
const shortOpts: QuestionOptions = { kind: 'short_answer', inputHint: '', maxLength: 20 };

test('trắc nghiệm một đáp án: đúng được đủ điểm, sai/bỏ trống 0 điểm', () => {
    const q = { id: 'q', type: 'single_choice' as const, options: mcOpts, score: 0.25 };
    const key = { correctAnswer: { choice: 'C' }, acceptedAnswers: [], gradingRule: {}, partialCreditRule: { mode: 'none' as const } };
    assert.deepEqual(gradeQuestion(q, key, { choice: 'C' }), { outcome: 'correct', earned: 0.25 });
    assert.deepEqual(gradeQuestion(q, key, { choice: 'A' }), { outcome: 'incorrect', earned: 0 });
    assert.deepEqual(gradeQuestion(q, key, null), { outcome: 'blank', earned: 0 });
});

test('Đúng/Sai: mặc định đúng hết mới có điểm; bảng điểm từng phần do đề quy định', () => {
    const key = { correctAnswer: { values: { a: true, b: false, c: true, d: true } }, acceptedAnswers: [], gradingRule: {}, partialCreditRule: { mode: 'none' as const } };
    const q = { id: 'q', type: 'true_false' as const, options: tfOpts, score: 1 };
    const three = { values: { a: true, b: false, c: true, d: false } };
    assert.deepEqual(gradeQuestion(q, key, three), { outcome: 'incorrect', earned: 0 });
    assert.deepEqual(gradeQuestion(q, key, key.correctAnswer), { outcome: 'correct', earned: 1 });
    const tiers = { ...key, partialCreditRule: { mode: 'tiers' as const, tiers: [0, 0.1, 0.25, 0.5, 1] } };
    assert.deepEqual(gradeQuestion(q, tiers, three), { outcome: 'partial', earned: 0.5 });
    assert.deepEqual(gradeQuestion(q, tiers, { values: { a: true } }), { outcome: 'partial', earned: 0.1 });
    assert.deepEqual(gradeQuestion(q, tiers, { values: { a: false, b: true, c: false, d: false } }), { outcome: 'incorrect', earned: 0 });
    const prop = { ...key, partialCreditRule: { mode: 'proportional' as const } };
    assert.deepEqual(gradeQuestion(q, prop, three), { outcome: 'partial', earned: 0.75 });
});

test('Ghép hợp: chia điểm theo số cặp đúng khi đề cho phép', () => {
    const q = { id: 'q', type: 'matching' as const, options: matchOpts, score: 1 };
    const key = { correctAnswer: { pairs: { '1': 'b', '2': 'c', '3': 'a' } }, acceptedAnswers: [], gradingRule: {}, partialCreditRule: { mode: 'proportional' as const } };
    assert.deepEqual(gradeQuestion(q, key, { pairs: { '1': 'b', '2': 'c', '3': 'a' } }), { outcome: 'correct', earned: 1 });
    const r = gradeQuestion(q, key, { pairs: { '1': 'b', '2': 'a', '3': 'd' } });
    assert.equal(r.outcome, 'partial');
    assert.ok(Math.abs(r.earned - 1 / 3) < 1e-6);
    const none = { ...key, partialCreditRule: { mode: 'none' as const } };
    assert.equal(gradeQuestion(q, none, { pairs: { '1': 'b', '2': 'c' } }).earned, 0);
});

test('Trả lời ngắn: chuẩn hoá dấu phẩy thập phân, khoảng trắng, phân số, sai số', () => {
    const r = DEFAULT_SHORT_RULE;
    assert.ok(shortAnswerMatches('0,47', ['0,47'], r));
    assert.ok(shortAnswerMatches('0.47', ['0,47'], r));
    assert.ok(shortAnswerMatches(' 0,470 ', ['0,47'], r));
    assert.ok(!shortAnswerMatches('0,46', ['0,47'], r));
    assert.ok(shortAnswerMatches('1/2', ['0,5'], r));
    assert.ok(shortAnswerMatches('−3', ['-3'], r));
    assert.ok(shortAnswerMatches('x = 2', ['X=2'], r));
    assert.ok(!shortAnswerMatches('x = 2', ['X=2'], { ...r, caseSensitive: true }));
    assert.ok(shortAnswerMatches('3,14', ['3,1416'], { ...r, tolerance: 0.01 }));
    assert.ok(!shortAnswerMatches('', ['0'], r));
    assert.equal(parseNumber('2,5', true), 2.5);
    assert.equal(parseNumber('-3/4', true), -0.75);
    assert.equal(parseNumber('abc', true), null);
    // đáp án chấp nhận thêm
    const q = { id: 'q', type: 'short_answer' as const, options: shortOpts, score: 1 };
    const key = { correctAnswer: { text: '7/15' }, acceptedAnswers: ['0,47'], gradingRule: { shortAnswer: { ...r, numeric: false } }, partialCreditRule: { mode: 'none' as const } };
    assert.equal(gradeQuestion(q, key, { text: '0,47' }).outcome, 'correct');
    assert.equal(gradeQuestion(q, key, { text: '7/15' }).outcome, 'correct');
    assert.equal(gradeQuestion(q, key, { text: '0,4667' }).outcome, 'incorrect');
});

test('Tổng điểm và làm tròn theo cấu hình', () => {
    assert.equal(roundScore(2.345, 2, 'half_up'), 2.35);
    assert.equal(roundScore(2.345, 2, 'floor'), 2.34);
    assert.equal(roundScore(1 / 3 + 0.25, 2, 'half_up'), 0.58);
    assert.equal(roundScore(0.1 + 0.2, 1, 'half_up'), 0.3);
    const qs = [
        { id: '1', type: 'single_choice' as const, options: mcOpts, score: 0.25 },
        { id: '2', type: 'matching' as const, options: matchOpts, score: 1 },
        { id: '3', type: 'short_answer' as const, options: shortOpts, score: 0.5 }
    ];
    const keys = {
        '1': { correctAnswer: { choice: 'A' }, acceptedAnswers: [], gradingRule: {}, partialCreditRule: { mode: 'none' as const } },
        '2': { correctAnswer: { pairs: { '1': 'a', '2': 'b', '3': 'c' } }, acceptedAnswers: [], gradingRule: {}, partialCreditRule: { mode: 'proportional' as const } },
        '3': { correctAnswer: { text: '5' }, acceptedAnswers: [], gradingRule: {}, partialCreditRule: { mode: 'none' as const } }
    };
    const g = gradeAll(qs, keys, { '1': { choice: 'A' }, '2': { pairs: { '1': 'a' } }, '3': null }, { decimals: 2, mode: 'half_up' });
    assert.equal(g.totalScore, 0.58);
    assert.equal(g.maxScore, 1.75);
    assert.deepEqual([g.correctCount, g.partialCount, g.incorrectCount, g.blankCount], [1, 1, 0, 1]);
    assert.throws(() => gradeAll(qs, { '1': keys['1'] }, {}, { decimals: 2, mode: 'half_up' }), /Thiếu đáp án/);
});
