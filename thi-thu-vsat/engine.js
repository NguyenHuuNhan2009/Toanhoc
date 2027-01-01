// Shared by the offline practice page and by the Node tests.
(function () {
  'use strict';

  // Bound work before parsing files or building the question interface.
  const importLimits = Object.freeze({
    documentBytes: 20 * 1024 * 1024,
    pdfBytes: 100 * 1024 * 1024,
    textChars: 20 * 1024 * 1024,
    examTextChars: 2 * 1024 * 1024,
    fieldChars: 100000,
    questions: 500,
    items: 100,
    tableRows: 200,
    tableColumns: 50,
    imageChars: 4 * Math.ceil(5 * 1024 * 1024 / 3),
    allImageChars: 20 * 1024 * 1024,
    docxExpandedBytes: 64 * 1024 * 1024,
    docxEntries: 2000,
    pdfPages: 2000,
  });

  function validateImportSize(size, format) {
    if (!Number.isSafeInteger(size) || size < 1) throw new Error('Tệp này trống hoặc có dung lượng không hợp lệ.');
    const maximum = format === 'pdf' ? importLimits.pdfBytes : importLimits.documentBytes;
    if (size > maximum) throw new Error('Tệp ' + (format === 'pdf' ? 'PDF' : 'DOCX, TXT hoặc JSON') +
      ' vượt giới hạn ' + maximum / 1024 / 1024 + ' MiB. Hãy chia nhỏ tệp.');
  }

  async function inspectDocx(file) {
    // Stream every entry through a bounded preflight before Mammoth can retain
    // expanded buffers. Both ZIP metadata and actual output must fit the limits.
    validateImportSize(file.size, 'docx');
    const invalid = () => new Error('Tệp DOCX không hợp lệ hoặc dùng định dạng nén chưa hỗ trợ.');
    const tailStart = Math.max(0, file.size - 65557);
    const tail = new DataView(await file.slice(tailStart).arrayBuffer());
    let end = -1;
    for (let i = tail.byteLength - 22; i >= 0; i--) {
      if (tail.getUint32(i, true) === 0x06054b50 &&
          i + 22 + tail.getUint16(i + 20, true) === tail.byteLength) { end = i; break; }
    }
    if (end < 0 || tail.getUint16(end + 4, true) || tail.getUint16(end + 6, true)) throw invalid();
    const count = tail.getUint16(end + 10, true);
    const bytes = tail.getUint32(end + 12, true), offset = tail.getUint32(end + 16, true);
    if (count < 1 || count > importLimits.docxEntries || count !== tail.getUint16(end + 8, true) ||
        bytes > 1024 * 1024 || offset + bytes !== tailStart + end) throw invalid();
    const directory = new DataView(await file.slice(offset, offset + bytes).arrayBuffer());
    let cursor = 0, expanded = 0, actualTotal = 0;
    for (let i = 0; i < count; i++) {
      if (cursor + 46 > directory.byteLength || directory.getUint32(cursor, true) !== 0x02014b50) throw invalid();
      const compressed = directory.getUint32(cursor + 20, true);
      const size = directory.getUint32(cursor + 24, true);
      const localOffset = directory.getUint32(cursor + 42, true);
      const flags = directory.getUint16(cursor + 8, true), method = directory.getUint16(cursor + 10, true);
      const nameLength = directory.getUint16(cursor + 28, true);
      const next = cursor + 46 + nameLength + directory.getUint16(cursor + 30, true) + directory.getUint16(cursor + 32, true);
      if (flags & 1 || ![0, 8].includes(method) || next > directory.byteLength ||
          compressed === 0xffffffff || size === 0xffffffff ||
          localOffset + 30 + compressed > offset) throw invalid();
      expanded += size;
      if (expanded > importLimits.docxExpandedBytes)
        throw new Error('DOCX vượt giới hạn 64 MiB sau giải nén. Hãy giảm hình ảnh hoặc chia nhỏ tệp.');
      const local = new DataView(await file.slice(localOffset, localOffset + 30).arrayBuffer());
      if (local.byteLength !== 30 || local.getUint32(0, true) !== 0x04034b50 ||
          local.getUint16(6, true) !== flags || local.getUint16(8, true) !== method ||
          local.getUint16(26, true) !== nameLength ||
          (!(flags & 8) && (local.getUint32(18, true) !== compressed || local.getUint32(22, true) !== size))) throw invalid();
      const start = localOffset + 30 + nameLength + local.getUint16(28, true);
      if (start + compressed > offset || (method === 0 && compressed !== size)) throw invalid();
      const localName = new Uint8Array(await file.slice(localOffset + 30, localOffset + 30 + nameLength).arrayBuffer());
      const centralName = new Uint8Array(directory.buffer, directory.byteOffset + cursor + 46, nameLength);
      if (localName.length !== nameLength || localName.some((value, j) => value !== centralName[j])) throw invalid();
      let stream = file.slice(start, start + compressed).stream();
      if (method === 8) {
        let decoder;
        try {
          if (typeof DecompressionStream !== 'function') throw Error();
          decoder = new DecompressionStream('deflate-raw');
        } catch {
          throw new Error('Trình duyệt chưa hỗ trợ kiểm tra DOCX an toàn. Hãy cập nhật Chrome hoặc Edge rồi thử lại.');
        }
        stream = stream.pipeThrough(decoder);
      }
      const reader = stream.getReader();
      let actual = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          actual += value.byteLength;
          actualTotal += value.byteLength;
          if (actual > size || actualTotal > importLimits.docxExpandedBytes) {
            await reader.cancel().catch(() => {});
            throw invalid();
          }
        }
        if (actual !== size) throw invalid();
      } catch {
        await reader.cancel().catch(() => {});
        throw invalid();
      } finally {
        reader.releaseLock();
      }
      cursor = next;
    }
    if (cursor !== directory.byteLength) throw invalid();
  }

  const template = String.raw`Tên đề: Đề luyện tập V-SAT môn Toán
Môn: Toán
Thời gian: 15 phút

Câu 1 [Đúng/Sai]
Cho hàm số $f(x)=x^2-4x+3$.
a) Đồ thị có trục đối xứng $x=2$.
b) Giá trị nhỏ nhất của hàm số là $1$.
c) Đồ thị cắt trục hoành tại hai điểm phân biệt.
d) Hàm số nghịch biến trên khoảng $(2,5)$.
Đáp án: Đ, S, Đ, S
Lời giải: Ta có $f(x)=(x-2)^2-1=(x-1)(x-3)$. Parabol có đỉnh $(2,-1)$, cắt trục hoành tại $x=1$ và $x=3$, đồng biến khi $x>2$.

Câu 2 [Trắc nghiệm]
Phương trình $2^{x+1}=16$ có nghiệm là
A. $x=2$
B. $x=3$
C. $x=4$
D. $x=5$
Đáp án: B
Lời giải: Vì $16=2^4$ nên $x+1=4$, suy ra $x=3$.

Câu 3 [Ghép cột]
Ghép mỗi biểu thức với giá trị tương ứng.
1. $\sqrt{25}$
2. $\log_2 8$
3. $2^3$
4. $\sin 90^\circ$
A. $8$
B. $5$
C. $3$
D. $0$
E. $1$
Đáp án: B, C, A, E
Lời giải: Các giá trị lần lượt là $5$, $3$, $8$ và $1$.

Câu 4 [Trả lời ngắn]
Tính giá trị của $\displaystyle\int_0^1 (x+2)\,dx$.
Đáp án: 2,5
Lời giải: Một nguyên hàm là $F(x)=\frac{x^2}{2}+2x$. Hiệu $F(1)-F(0)$ bằng $2{,}5$.
`;

  function fold(text) {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[\s_/-]+/g, '');
  }

  function requiredString(value, field, budget) {
    if (typeof value !== 'string') throw new Error(field + ' không được để trống.');
    if (value.length > importLimits.fieldChars) throw new Error(field + ' vượt giới hạn 100.000 ký tự.');
    if (budget && (budget.text -= value.length) < 0) throw new Error('Nội dung đề vượt giới hạn 2 triệu ký tự. Hãy chia nhỏ đề.');
    if (!value.trim()) throw new Error(field + ' không được để trống.');
    return value.trim();
  }

  function questionType(value) {
    switch (fold(requiredString(value, 'Dạng câu hỏi'))) {
      case 'tf':
      case 'dungsai':
        return 'tf';
      case 'choice':
      case 'tracnghiem':
        return 'choice';
      case 'match':
      case 'ghepcot':
        return 'match';
      case 'short':
      case 'traloingan':
        return 'short';
      default:
        throw new Error(
          'Dạng câu hỏi không hợp lệ. Hãy dùng Đúng/Sai, Trắc nghiệm, Ghép cột hoặc Trả lời ngắn.',
        );
    }
  }

  function boolKey(value) {
    if (typeof value === 'boolean') return value;
    const key = typeof value === 'string' ? fold(value) : '';
    if (['d', 'dung', 'true'].includes(key)) return true;
    if (['s', 'sai', 'false'].includes(key)) return false;
    throw new Error('Mỗi mệnh đề cần một đáp án Đ hoặc S.');
  }

  function option(value, count) {
    const letter = typeof value === 'string' ? value.trim().toUpperCase() : '';
    return /^[A-Z]$/.test(letter) && letter.charCodeAt(0) - 65 < count ? letter : null;
  }

  // Compare decimal strings exactly, including numbers beyond binary float precision.
  function decimal(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    const text = String(value).trim().replace(/^−/, '-').replace(',', '.');
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
    const [whole, fraction = ''] = text.replace(/^[+-]/, '').split('.');
    const left = whole.replace(/^0+/, '') || '0';
    const right = fraction.replace(/0+$/, '');
    const sign = text[0] === '-' && (left !== '0' || right) ? '-' : '';
    return sign + left + (right ? '.' + right : '');
  }

  // Exact rational values, including fractions typed with either decimal separator.
  function rational(value) {
    if (typeof value !== 'string' && typeof value !== 'number') return null;
    const text = String(value).trim().replaceAll('−', '-').replaceAll('⁄', '/');
    const number = decimal(text);
    if (number !== null) return [number.replace('.', ''), '1' + '0'.repeat(number.split('.')[1]?.length || 0)];
    const pair = text.match(/^([+-]?\d{1,100})\s*\/\s*([+-]?\d{1,100})$/);
    return pair && BigInt(pair[2]) !== 0n ? [pair[1], pair[2]] : null;
  }

  // Arithmetic on small polynomials. No student input is executed as JavaScript.
  function multiply(a, b) {
    if (a.length + b.length > 50) throw new Error('Bậc quá cao');
    const out = Array(a.length + b.length - 1).fill(0n);
    a.forEach((x, i) => b.forEach((y, j) => (out[i + j] += x * y)));
    if (out.some((c) => c.toString().length > 512)) throw new Error('Hệ số quá lớn');
    return out;
  }
  function combine(a, b, sign) {
    const out = Array.from({ length: Math.max(a.length, b.length) }, (_, i) =>
      (a[i] ?? 0n) + sign * (b[i] ?? 0n));
    while (out.length > 1 && out.at(-1) === 0n) out.pop();
    return out;
  }
  function expression(value) {
    const raw = String(value ?? '').trim();
    if (!raw || raw.length > 120 || /\d\s+\d/.test(raw)) return null;
    const text = raw.toLowerCase().replace(/\s+/g, '').replace(/^[yf]['′’](?:\(x\))?=/, '')
      .replace(/[−–]/g, '-').replace(/[×·⋅]/g, '*').replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/\*\*/g, '^').replace(/[\[{]/g, '(').replace(/[\]}]/g, ')').replace(/,/g, '.');
    const tokens = text.match(/\d+(?:\.\d+)?|[x()+\-*/^]/g);
    if (!tokens || tokens.join('') !== text) return null;
    let i = 0;
    function factor() {
      const token = tokens[i++];
      if (token === '+' || token === '-') {
        const [a, b] = factor();
        return [token === '-' ? a.map((c) => -c) : a, b];
      }
      let pair;
      if (token === '(') {
        pair = sum();
        if (tokens[i++] !== ')') throw new Error('Thiếu dấu ngoặc');
      } else if (token === 'x') pair = [[0n, 1n], [1n]];
      else if (/^\d/.test(token)) {
        const [a, b] = rational(token);
        pair = [[BigInt(a)], [BigInt(b)]];
      } else throw new Error('Thiếu toán hạng');
      if (tokens[i] !== '^') return pair;
      i++;
      const wrapped = tokens[i] === '(';
      if (wrapped) i++;
      const negative = tokens[i] === '-';
      if (negative) i++;
      const n = tokens[i++];
      if (!/^[0-8]$/.test(n) || (wrapped && tokens[i++] !== ')')) throw new Error('Số mũ không hợp lệ');
      if (negative) pair.reverse();
      if (pair[1].every((v) => !v)) throw new Error('Mẫu bằng 0');
      return pair.map((p) => {
        let result = [1n];
        for (let k = 0; k < Number(n); k++) result = multiply(result, p);
        return result;
      });
    }
    function product() {
      let [a, b] = factor();
      while (['*', '/', '(', 'x'].includes(tokens[i])) {
        const op = tokens[i];
        if (op === '*' || op === '/') i++;
        const [c, d] = factor();
        if (op === '/' && c.every((v) => !v)) throw new Error('Mẫu bằng 0');
        a = multiply(a, op === '/' ? d : c);
        b = multiply(b, op === '/' ? c : d);
      }
      return [a, b];
    }
    function sum() {
      let [a, b] = product();
      while (tokens[i] === '+' || tokens[i] === '-') {
        const sign = tokens[i++] === '+' ? 1n : -1n;
        const [c, d] = product();
        a = combine(multiply(a, d), multiply(b, c), sign);
        b = multiply(b, d);
      }
      return [a, b];
    }
    try {
      const [a, b] = sum();
      return i === tokens.length && a.length <= 24 && b.length <= 24 ? [a, b] : null;
    } catch {
      return null;
    }
  }

  // A half-line can be written as an inequality in either direction or as an interval.
  function halfLine(value) {
    const raw = String(value ?? '').trim().toLowerCase();
    if (raw.length > 120 || /\d\s+\d/.test(raw)) return null;
    const s = raw.replace(/\s+/g, '').replace(/^(?:s=|x∈|xin)/, '').replace(/−/g, '-')
      .replace(/\\?(?:infty|infinity|inf)|oo/g, '∞').replace(/≥/g, '>=').replace(/≤/g, '<=')
      .replace(/e\^(?:1|\(1\))|exp\(1\)/g, 'e');
    const bound = (x) => x === 'e' ? 'e' : decimal(x);
    let match = s.match(/^x([<>]=?)(.+)$/);
    if (match && bound(match[2]) !== null) return match[1] + bound(match[2]);
    match = s.match(/^(.+?)([<>]=?)x$/);
    if (match && bound(match[1]) !== null) return (match[2][0] === '<' ? '>' : '<') + match[2].slice(1) + bound(match[1]);
    match = s.match(/^([([\]])(.+)[;,]\+?∞[)\[]$/);
    if (match && bound(match[2]) !== null) return (match[1] === '[' ? '>=' : '>') + bound(match[2]);
    match = s.match(/^[([]-∞[;,](.+)([)\][(])$/);
    if (match && bound(match[1]) !== null) return (match[2] === ']' ? '<=' : '<') + bound(match[1]);
    return null;
  }
  function shortValue(q, response) {
    if (q.format === 'expression') return expression(response);
    if (q.format === 'interval') return halfLine(response);
    return rational(response);
  }
  function sameShort(q, response) {
    const given = shortValue(q, response), expected = shortValue(q, q.answer);
    if (given === null || expected === null) return false;
    if (q.format === 'interval') return given === expected;
    if (q.format === 'expression') {
      try {
        return combine(multiply(given[0], expected[1]), multiply(expected[0], given[1]), -1n)
          .every((v) => v === 0n);
      } catch { return false; }
    }
    return BigInt(given[0]) * BigInt(expected[1]) === BigInt(expected[0]) * BigInt(given[1]);
  }

  function normalizeQuestion(raw, index, ungraded = false, budget) {
    try {
      if (!raw || typeof raw !== 'object') throw new Error('Thiếu dữ liệu câu hỏi.');
      const text = (value, field) => requiredString(value, field, budget);
      const type = questionType(raw.type);
      const q = { type, prompt: text(raw.prompt, 'Nội dung câu hỏi') };
      for (const field of ['context', 'explanation', 'imageAlt']) {
        if (raw[field] != null && raw[field] !== '') {
          const title = { context: 'Ngữ liệu', explanation: 'Lời giải', imageAlt: 'Mô tả hình' }[field];
          q[field] = text(raw[field], title);
        }
      }
      if (raw.table != null) {
        const width = raw.table?.[0]?.length;
        if (raw.table.length > importLimits.tableRows || width > importLimits.tableColumns)
          throw new Error('Bảng chỉ được có tối đa 200 hàng và 50 cột.');
        if (!Array.isArray(raw.table) || raw.table.length < 2 || !width ||
            !raw.table.every((row) => Array.isArray(row) && row.length === width))
          throw new Error('Bảng cần có tiêu đề và các hàng cùng số cột.');
        q.table = raw.table.map((row) => row.map((s) => text(s, 'Ô dữ liệu')));
      }
      if (raw.figure != null) {
        if (!['variation2', 'variation16', 'derivative', 'ladder', 'core',
          'lh1q2', 'lh1q8', 'lh1q16', 'lh1q20', 'lh2q19', 'lh2q23',
          'd18q8', 'd18q17', 'd18q20', 'd18q23', 'd18q24', 'd18q25',
          'd19q16', 'd19q18', 'd19q23',
          'rectPyramid', 'midPyramid', 'rhombusPyramid', 'trianglePyramid', 'paperPrism',
          'tiltedTank', 'splitTrend', 'curvePair', 'timber'].includes(raw.figure))
          throw new Error('Không tìm thấy hình minh họa trong thư viện.');
        q.figure = raw.figure;
      }
      if (raw.image != null && raw.image !== '') {
        if (typeof raw.image === 'string' && (raw.image.length > importLimits.imageChars ||
            (budget && (budget.images -= raw.image.length) < 0)))
          throw new Error('Ảnh vượt giới hạn 5 MiB mỗi ảnh hoặc tổng ảnh trong đề quá lớn. Hãy giảm dung lượng ảnh.');
        if (
          typeof raw.image !== 'string' ||
          !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(raw.image)
        ) {
          throw new Error('Chỉ nhận ảnh PNG, JPEG hoặc WebP được nhúng dưới dạng base64.');
        }
        q.image = raw.image;
      }

      const multi = type === 'tf' || type === 'match';
      if (multi) {
        if (!Array.isArray(raw.items) || !raw.items.length) throw new Error('Thiếu các ý cần trả lời.');
        if (raw.items.length > importLimits.items) throw new Error('Mỗi câu chỉ được có tối đa 100 ý.');
        q.items = Array.from(raw.items, (item, i) => text(item, 'Ý ' + (i + 1)));
        if (!ungraded && (!Array.isArray(raw.answer) || raw.answer.length !== q.items.length)) {
          throw new Error('Cần đủ ' + q.items.length + ' đáp án theo thứ tự các ý.');
        }
      } else if (raw.items?.length) {
        throw new Error('Câu này không dùng các ý nhỏ. Hãy kiểm tra dạng câu hỏi.');
      }
      if (type === 'match' || type === 'choice') {
        if (!Array.isArray(raw.options) || raw.options.length < 2 || raw.options.length > 26) {
          throw new Error('Cần từ 2 đến 26 phương án, bắt đầu bằng A.');
        }
        q.options = Array.from(raw.options, (item, i) =>
          text(item, 'Phương án ' + String.fromCharCode(65 + i)),
        );
      } else if (raw.options?.length) {
        throw new Error('Câu này không dùng phương án A, B, C. Hãy kiểm tra dạng câu hỏi.');
      }
      if (type === 'short' && raw.format != null) {
        if (!['expression', 'interval'].includes(raw.format)) throw new Error('Kiểu trả lời ngắn chưa được hỗ trợ.');
        q.format = raw.format;
      }
      if (ungraded) return q;
      const letterKey = (value) => {
        const key = option(value, q.options.length);
        if (!key)
          throw new Error(
            'Đáp án phải là chữ cái từ A đến ' + String.fromCharCode(64 + q.options.length) + '.',
          );
        return key;
      };
      if (type === 'tf') q.answer = Array.from(raw.answer, boolKey);
      if (type === 'match') q.answer = Array.from(raw.answer, letterKey);
      if (type === 'choice') q.answer = letterKey(raw.answer);
      if (type === 'short') {
        if (typeof raw.answer === 'string' && raw.answer.length > importLimits.fieldChars)
          throw new Error('Đáp án vượt giới hạn 100.000 ký tự.');
        if (typeof raw.answer === 'string' && budget && (budget.text -= raw.answer.length) < 0)
          throw new Error('Nội dung đề vượt giới hạn 2 triệu ký tự. Hãy chia nhỏ đề.');
        if (shortValue(q, raw.answer) === null) throw new Error(q.format
          ? 'Đáp án không đúng định dạng của câu hỏi.'
          : 'Đáp án ngắn phải là một số hoặc phân số, ví dụ −2,5 hoặc 3/4.');
        q.answer = String(raw.answer).trim();
      }
      return q;
    } catch (error) {
      throw new Error('Câu ' + (index + 1) + ' – ' + error.message);
    }
  }

  function normalizeExam(raw) {
    if (!raw || !Array.isArray(raw.questions) || !raw.questions.length)
      throw new Error('Đề cần có ít nhất một câu hỏi.');
    if (raw.questions.length > importLimits.questions) throw new Error('Mỗi đề chỉ được có tối đa 500 câu hỏi.');
    const budget = { text: importLimits.examTextChars, images: importLimits.allImageChars };
    const text = (value, field) => requiredString(value, field, budget);
    const duration =
      typeof raw.duration === 'string' && /^\d+$/.test(raw.duration.trim())
        ? Number(raw.duration)
        : raw.duration;
    if (!Number.isSafeInteger(duration) || duration <= 0 || !Number.isSafeInteger(duration * 60000)) {
      throw new Error('Thời gian làm bài phải là số phút nguyên dương.');
    }
    const exam = {
      title: text(raw.title, 'Tên đề'),
      subject: text(raw.subject ?? 'Toán', 'Tên môn học'),
      duration,
      questions: Array.from(raw.questions, (q, i) => normalizeQuestion(q, i, raw.ungraded === true, budget)),
    };
    // A source may omit a numbered question. Keep its printed labels separate
    // from the zero-based answer indexes used in saved sessions and scoring.
    let last = 0;
    raw.questions.forEach((rawQuestion, i) => {
      const number = rawQuestion.number ?? i + 1;
      if (!Number.isSafeInteger(number) || number <= last || number > 9999)
        throw new Error('Số thứ tự câu hỏi phải là số nguyên dương tăng dần, tối đa 9999.');
      if (number !== i + 1) exam.questions[i].number = number;
      last = number;
    });
    if (raw.notice != null) exam.notice = text(raw.notice, 'Lưu ý về đề');
    if (raw.ungraded === true) exam.ungraded = true;
    if (raw.source != null) exam.source = text(raw.source, 'Nguồn đề');
    if (raw.keyNote != null) exam.keyNote = text(raw.keyNote, 'Ghi chú đáp án');
    if (Array.isArray(raw.edits) && raw.edits.length) {
      if (raw.edits.length > 100) throw new Error('Mỗi đề chỉ được có tối đa 100 ghi chú hiệu đính.');
      exam.edits = raw.edits.map((line) => text(line, 'Ghi chú hiệu đính'));
    }
    if (typeof raw.id === 'string' && raw.id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(raw.id) && !(raw.id in Object.prototype)) {
      exam.id = raw.id;
    } else {
      // Give the same imported file a stable key so a session can be resumed.
      const data = JSON.stringify(exam);
      let seed = 5381;
      for (let i = 0; i < data.length; i++) seed = Math.imul(seed, 33) ^ data.charCodeAt(i);
      exam.id = 'import-' + (seed >>> 0).toString(36);
    }
    return exam;
  }

  function parseText(text, filename) {
    const raw = {
      title: filename.replace(/\.[^.]*$/, '') || 'Đề luyện tập',
      subject: 'Toán',
      duration: 90,
      questions: [],
    };
    let q, field, lineNumber;
    const fail = (message) => {
      throw new Error('Dòng ' + lineNumber + ' – ' + message);
    };
    for (const [index, line] of text.split(/\r\n?|\n/).entries()) {
      lineNumber = index + 1;
      const row = line.trim();
      if (!row) continue;
      const heading = row.match(/^c[âa]u\s*(\d+)\s*[.:)]?\s*(?:\[([^\]]+)\]\s*[.:]?\s*)?(.*)$/i);
      if (heading) {
        if (raw.questions.length >= importLimits.questions) fail('Mỗi đề chỉ được có tối đa 500 câu hỏi.');
        if (Number(heading[1]) !== raw.questions.length + 1) fail('Cần đánh số câu liên tiếp từ 1.');
        q = { type: heading[2], prompt: heading[3], items: [], options: [] };
        raw.questions.push(q);
        field = 'prompt';
        continue;
      }
      const pair = row.match(/^([^:]+):\s*(.*)$/);
      const label = pair ? fold(pair[1]) : '';
      if (!q) {
        if (label === 'tende' || label === 'de') raw.title = pair[2];
        else if (label === 'mon' || label === 'monhoc') raw.subject = pair[2];
        else if (label === 'thoigian') raw.duration = pair[2].replace(/\s*ph[úu]t$/i, '');
        else fail('Hãy dùng mẫu TXT, bắt đầu bằng “Tên đề”, “Môn”, “Thời gian” hoặc “Câu 1”.');
        continue;
      }
      const fields = {
        ngulieu: 'context',
        debai: 'prompt',
        cauhoi: 'prompt',
        dapan: 'answer',
        loigiai: 'explanation',
        giaithich: 'explanation',
      };
      if (Object.hasOwn(fields, label)) {
        field = fields[label];
        if (q[field]) fail('Mục “' + pair[1] + '” đã có nội dung.');
        q[field] = pair[2];
        continue;
      }
      const item = row.match(/^(\d+|[a-zA-Z])[.)]\s*(.+)$/);
      if (item && field !== 'explanation' && field !== 'context') {
        const marker = item[1];
        field = /^[A-Z]$/.test(marker) ? 'options' : 'items';
        if (q[field].length >= (field === 'options' ? 26 : importLimits.items)) fail('Số ý hoặc phương án trong câu vượt giới hạn.');
        const order = /^\d+$/.test(marker) ? Number(marker) : marker.toUpperCase().charCodeAt(0) - 64;
        if (order !== q[field].length + 1)
          fail('Hãy đánh số các ý từ 1 hoặc a và ghi các phương án từ A theo thứ tự.');
        q[field].push(item[2]);
      } else if (Array.isArray(q[field])) {
        q[field][q[field].length - 1] += '\n' + row;
      } else {
        q[field] = q[field] ? q[field] + '\n' + row : row;
      }
    }
    for (const [index, entry] of raw.questions.entries()) {
      const inferred = entry.items.length
        ? entry.options.length
          ? 'match'
          : 'tf'
        : entry.options.length
          ? 'choice'
          : 'short';
      try {
        entry.type = entry.type ? questionType(entry.type) : inferred;
      } catch (error) {
        throw new Error('Câu ' + (index + 1) + ' – ' + error.message);
      }
      if (!entry.answer) throw new Error('Câu ' + (index + 1) + ' – Thiếu dòng “Đáp án”.');
      if (entry.type === 'tf' || entry.type === 'match') {
        const tokens = entry.answer.split(/[,;\s]+/).filter(Boolean);
        entry.answer =
          tokens.length === 1 && tokens[0].length === entry.items.length && entry.items.length > 1
            ? [...tokens[0]]
            : tokens;
      }
    }
    return raw;
  }

  function parseFileText(text, filename = '') {
    if (typeof text === 'string' && text.length > importLimits.textChars)
      throw new Error('Nội dung tệp vượt giới hạn 20 triệu ký tự. Hãy chia nhỏ tệp.');
    if (typeof text !== 'string' || !text.trim()) throw new Error('Tệp đề thi trống.');
    text = text.trim().normalize('NFC');
    if (/\.json$/i.test(filename) || /^[{\[]/.test(text)) {
      let raw;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new Error('Tệp JSON sai cú pháp. Hãy kiểm tra dấu ngoặc, dấu phẩy và dấu nháy kép.');
      }
      return normalizeExam(raw);
    }
    return normalizeExam(parseText(text, filename));
  }

  // Only inspect the response, so a blank PDF answer sheet works without a key.
  function missingParts(q, response) {
    const missing = [];
    if (q.type !== 'tf' && q.type !== 'match') return missing;
    const values = Array.isArray(response) ? response : [];
    q.items.forEach((_, i) => {
      const answered = q.type === 'tf' ? typeof values[i] === 'boolean' : option(values[i], q.options.length);
      if (!answered) missing.push(i);
    });
    return missing;
  }

  function progress(q, response) {
    if (q.type === 'tf' || q.type === 'match') {
      if (!Array.isArray(response)) return 'empty';
      const remaining = missingParts(q, response).length;
      return remaining === q.items.length ? 'empty' : remaining === 0 ? 'done' : 'partial';
    }
    if (response == null || String(response).trim() === '') return 'empty';
    const valid = q.type === 'short' ? shortValue(q, response) !== null : !!option(response, q.options.length);
    return valid ? 'done' : 'partial';
  }

  function grade(q, response) {
    if (q.answer === undefined) throw new Error('Câu hỏi chưa có đáp án để chấm điểm.');
    let parts;
    if (q.type === 'tf' || q.type === 'match') {
      const values = Array.isArray(response) ? response : [];
      parts = q.answer.map(
        (key, i) => key === (q.type === 'tf' ? values[i] : option(values[i], q.options.length)),
      );
    } else if (q.type === 'choice') {
      parts = [option(response, q.options.length) === q.answer];
    } else {
      parts = [sameShort(q, response)];
    }
    const earned = parts.filter(Boolean).length;
    return { earned, possible: parts.length, correct: earned === parts.length, parts };
  }

  function score(exam, responses = []) {
    if (exam.ungraded) return null;
    const max = 150;
    let units = 0,
      correct = 0,
      wrong = 0,
      empty = 0;
    exam.questions.forEach((q, i) => {
      const result = grade(q, responses[i]);
      units += result.earned / result.possible;
      if (result.correct) correct++;
      else if (progress(q, responses[i]) === 'empty') empty++;
      else wrong++;
    });
    const points = Math.round((units * max * 100) / exam.questions.length) / 100;
    return { points, max, correct, wrong, empty };
  }

  const api = { normalizeExam, parseFileText, validateImportSize, inspectDocx, importLimits, progress, missingParts, grade, score, template };
  if (typeof window !== 'undefined') window.ExamEngine = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})();
