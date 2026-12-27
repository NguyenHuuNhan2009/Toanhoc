// Convert a numbered answer sheet into practice questions for a companion PDF.
(function () {
  'use strict';

  const template = '1. Đ S Đ S\n2. B\n3. A C B D\n4. 2,5';

  function options(count) {
    return Array.from({ length: count }, (_, i) => 'Phương án ' + String.fromCharCode(65 + i));
  }

  function parseAnswer(n, text) {
    const ref = 'câu ' + n + ' trong đề PDF.';
    if (/^[+−-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(text)) {
      return { type: 'short', prompt: 'Nhập đáp án cho ' + ref, answer: text };
    }
    if (/^[+−-]?\d{1,100}\s*[/⁄]\s*[+−-]?\d{1,100}$/.test(text) && !/[/⁄]\s*[+−-]?0+$/.test(text)) {
      return { type: 'short', prompt: 'Nhập đáp án cho ' + ref, answer: text };
    }
    const upper = text.toUpperCase();
    // A single D is the fourth choice. D in a sequence of D/S means Đúng.
    if (/^[A-D]$/.test(upper)) {
      return { type: 'choice', prompt: 'Chọn đáp án cho ' + ref, options: options(4), answer: upper };
    }
    const parts = upper.split(/[,;\s/|–-]+/);
    const marks = parts.map((part) => {
      if (['ĐÚNG', 'ĐUNG', 'DUNG', 'TRUE'].includes(part)) return 'Đ';
      if (['SAI', 'FALSE'].includes(part)) return 'S';
      return part.replaceAll('D', 'Đ');
    });
    if (marks.every((mark) => /^[ĐS]+$/.test(mark))) {
      const answer = [...marks.join('')].map((mark) => mark === 'Đ');
      return {
        type: 'tf',
        prompt: 'Chọn Đúng hoặc Sai cho từng mệnh đề ở ' + ref,
        items: answer.map((_, i) => 'Mệnh đề ' + (i + 1)),
        answer,
      };
    }
    // Compact keys like ACBD and separated keys like A, C, B, D both work.
    const letters = parts.length === 1 ? [...upper] : parts;
    if (letters.length >= 2 && letters.every((letter) => /^[A-H]$/.test(letter))) {
      const count = letters.reduce((max, letter) => Math.max(max, letter.charCodeAt(0) - 64), 5);
      return {
        type: 'match',
        prompt: 'Chọn phương án tương ứng với từng ý ở ' + ref,
        items: letters.map((_, i) => 'Ý ' + (i + 1)),
        options: options(count),
        answer: letters,
      };
    }
    throw new Error(
      'Câu ' +
        n +
        ' có đáp án không hợp lệ. Hãy nhập Đ S Đ S, một chữ A–D, các chữ ghép cột A–H hoặc một số như −2,5 hay 3/4.',
    );
  }

  function build(title, duration, key) {
    if (typeof key !== 'string' || !key.trim())
      throw new Error('Hãy nhập đáp án cho đề PDF, mỗi câu một dòng.');
    const questions = [];
    for (const [index, source] of key
      .normalize('NFC')
      .split(/\r\n?|\n/)
      .entries()) {
      const line = source.trim();
      if (!line) continue;
      const expected = questions.length + 1;
      const row = line.match(/^(?:c[âa]u\s*)?(\d+)(?:\s*[.:)]\s*|\s+|$)(.*)$/i);
      if (!row)
        throw new Error(
          'Dòng ' + (index + 1) + ' thiếu số câu hoặc dấu phân cách. Hãy bắt đầu bằng “' + expected + '. ”.',
        );
      const n = Number(row[1]);
      if (n !== expected) {
        throw new Error(
          'Dòng ' +
            (index + 1) +
            ' cần là câu ' +
            expected +
            ' nhưng đang ghi câu ' +
            n +
            '. Hãy đánh số liên tiếp từ 1.',
        );
      }
      if (!row[2].trim()) throw new Error('Câu ' + n + ' chưa có đáp án.');
      questions.push(parseAnswer(n, row[2].trim()));
    }
    return { title, duration, subject: 'Toán', questions };
  }

  // No answer is generated for a PDF whose key has not been provided yet.
  function blank(title, duration, counts, tfParts = 4, matchParts = 4, choices = 5) {
    const types = ['tf', 'choice', 'match', 'short'];
    const questions = [];
    const bounded = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
    if (!bounded(tfParts, 1, 12) || !bounded(matchParts, 1, 12) || !bounded(choices, 2, 8)) {
      throw new Error('Mỗi câu Đúng / Sai và Ghép cột cần 1–12 ý. Cột II cần 2–8 lựa chọn.');
    }
    if (
      !counts ||
      types.some((t) => !bounded(counts[t], 0, 500)) ||
      types.reduce((n, t) => n + counts[t], 0) > 500
    ) {
      throw new Error('Nhập số câu nguyên không âm cho từng dạng, tối đa 500 câu cho một đề PDF.');
    }
    for (const type of types) {
      for (let i = 0; i < counts[type]; i++) {
        const n = questions.length + 1;
        const prompt =
          {
            tf: 'Chọn Đúng hoặc Sai cho từng mệnh đề ở ',
            choice: 'Chọn đáp án cho ',
            match: 'Chọn phương án tương ứng với từng ý ở ',
            short: 'Nhập đáp án cho ',
          }[type] +
          'câu ' +
          n +
          ' trong đề PDF.';
        const q = { type, prompt };
        if (type === 'tf') q.items = Array.from({ length: tfParts }, (_, j) => 'Mệnh đề ' + (j + 1));
        if (type === 'choice') q.options = options(4);
        if (type === 'match') {
          q.items = Array.from({ length: matchParts }, (_, j) => 'Ý ' + (j + 1));
          q.options = options(choices);
        }
        questions.push(q);
      }
    }
    if (!questions.length) throw new Error('Vui lòng nhập ít nhất một câu.');
    return { title, duration, subject: 'Toán', ungraded: true, questions };
  }

  function addKey(exam, text) {
    const ref = build(exam.title, exam.duration, text);
    if (ref.questions.length !== exam.questions.length)
      throw new Error('Cần đủ đáp án cho ' + exam.questions.length + ' câu.');
    const questions = exam.questions.map((q, i) => {
      let { type, answer } = ref.questions[i];
      if (q.type === 'match' && type === 'choice' && q.items.length === 1) {
        type = 'match';
        answer = [answer];
      }
      if (q.type !== type) throw new Error('Câu ' + (i + 1) + ' có đáp án không khớp dạng câu hỏi.');
      return { ...q, answer };
    });
    return { ...exam, ungraded: false, questions };
  }

  const api = { template, build, blank, addKey };
  if (typeof window !== 'undefined') window.PdfKey = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})();
