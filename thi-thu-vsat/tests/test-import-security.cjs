const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const E = require('../engine.js');
const question = { type: 'short', prompt: 'Tính 1 + 1.', answer: '2' };
const exam = { title: 'Đề kiểm tra', subject: 'Toán', duration: 90, questions: [question] };

test('Import size checks reject large files before any read', async () => {
  assert.doesNotThrow(() => E.validateImportSize(20 * 1024 * 1024, 'docx'));
  assert.doesNotThrow(() => E.validateImportSize(100 * 1024 * 1024, 'pdf'));
  for (const format of ['docx', 'txt', 'json'])
    assert.throws(() => E.validateImportSize(20 * 1024 * 1024 + 1, format), /20 MiB/);
  assert.throws(() => E.validateImportSize(100 * 1024 * 1024 + 1, 'pdf'), /100 MiB/);
  for (const size of [NaN, Infinity, -1, 0, 1.5]) assert.throws(() => E.validateImportSize(size, 'txt'), /dung lượng/);
  let read = false;
  await assert.rejects(E.inspectDocx({ size: E.importLimits.documentBytes + 1, slice() { read = true; throw Error(); } }), /20 MiB/);
  assert.equal(read, false);
});

test('Normal exams and a 500-question PDF answer sheet remain supported', () => {
  assert.deepEqual(E.normalizeExam(exam), { ...exam, id: E.normalizeExam(exam).id });
  const full = E.normalizeExam({ ...exam, questions: Array(500).fill(question) });
  assert.equal(full.questions.length, 500);
  assert.equal(E.score(full, Array(500).fill('2')).points, 150);
  assert.deepEqual(E.parseFileText(JSON.stringify(exam)), E.normalizeExam(exam));
  assert.deepEqual(E.parseFileText(E.template).questions.map(q => q.type), ['tf', 'choice', 'match', 'short']);
});

test('Question, table, field and aggregate text limits prevent oversized interfaces', () => {
  const rejects = (q, pattern) => assert.throws(() => E.normalizeExam({ ...exam, questions: [q] }), pattern);
  assert.throws(() => E.normalizeExam({ ...exam, questions: Array(501).fill(question) }), /500 câu/);
  rejects({ ...question, prompt: 'a'.repeat(E.importLimits.fieldChars + 1) }, /100.000 ký tự/);
  rejects({ ...question, table: Array.from({ length: 201 }, () => ['x']) }, /200 hàng/);
  rejects({ ...question, table: [Array(51).fill('x'), Array(51).fill('y')] }, /50 cột/);
  rejects({ type: 'tf', prompt: 'Đúng hay sai?', items: Array(101).fill('Ý'), answer: Array(101).fill(true) }, /100 ý/);
  assert.throws(() => E.normalizeExam({ ...exam, questions: Array(22).fill({ ...question, prompt: 'a'.repeat(100000) }) }), /2 triệu ký tự/);
  rejects({ ...question, image: 'data:image/png;base64,' + 'A'.repeat(E.importLimits.imageChars) }, /5 MiB/);
  assert.throws(() => E.parseFileText(' '.repeat(E.importLimits.textChars + 1)), /20 triệu ký tự/);
});

function docxArchive(expanded = 10, changes = {}) {
  const { deflateRawSync, crc32 } = require('node:zlib');
  const method = changes.compression || 0, filename = Buffer.from('word/document.xml');
  const content = Buffer.alloc(changes.actualBytes || 10, 65);
  const compressed = method === 8 ? deflateRawSync(content) : content;
  const declaredCompressed = changes.compressedBytes ?? compressed.length;
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50);
  local.writeUInt16LE(method, 8);
  local.writeUInt32LE(crc32(content), 14);
  local.writeUInt32LE(declaredCompressed, 18);
  local.writeUInt32LE(expanded, 22);
  local.writeUInt16LE(filename.length, 26);
  const directory = Buffer.alloc(46);
  directory.writeUInt32LE(0x02014b50);
  directory.writeUInt16LE(method, 10);
  directory.writeUInt32LE(crc32(content), 16);
  directory.writeUInt32LE(declaredCompressed, 20);
  directory.writeUInt32LE(expanded, 24);
  directory.writeUInt16LE(filename.length, 28);
  if (changes.encrypted) directory.writeUInt16LE(1, 8);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(changes.entries || 1, 8);
  end.writeUInt16LE(changes.entries || 1, 10);
  end.writeUInt32LE(directory.length + filename.length, 12);
  end.writeUInt32LE(local.length + filename.length + compressed.length, 16);
  return new Blob([local, filename, compressed, directory, filename, end]);
}

test('DOCX preflight bounds declared and actual expansion before the Word parser runs', async () => {
  await E.inspectDocx(docxArchive());
  await E.inspectDocx(docxArchive(10, { compression: 8 }));
  await assert.rejects(E.inspectDocx(docxArchive(E.importLimits.docxExpandedBytes + 1)), /64 MiB sau giải nén/);
  await assert.rejects(E.inspectDocx(docxArchive(0xffffffff)), /DOCX không hợp lệ/);
  await assert.rejects(E.inspectDocx(docxArchive(10, { entries: 2001 })), /DOCX không hợp lệ/);
  await assert.rejects(E.inspectDocx(docxArchive(10, { encrypted: true })), /DOCX không hợp lệ/);
  await assert.rejects(E.inspectDocx(docxArchive(10, { compression: 99 })), /DOCX không hợp lệ/);
  await assert.rejects(E.inspectDocx(docxArchive(10, { compression: 8, actualBytes: 1024 * 1024 })), /DOCX không hợp lệ/);
  await assert.rejects(E.inspectDocx(docxArchive(10, { compression: 8, compressedBytes: 1 })), /DOCX không hợp lệ/);
  await assert.rejects(E.inspectDocx(new Blob(['not a ZIP document'])), /DOCX không hợp lệ/);
  const bytes = new Uint8Array(await docxArchive().arrayBuffer());
  await assert.rejects(E.inspectDocx(new Blob([bytes.subarray(0, bytes.length - 1)])), /DOCX không hợp lệ/);
});

test('DOCX validates local names, size fields and payload boundaries against the directory', async () => {
  const original = Buffer.from(await docxArchive().arrayBuffer());
  const localName = Buffer.from(original);
  localName[30] = 88;
  await assert.rejects(E.inspectDocx(new Blob([localName])), /DOCX không hợp lệ/);
  const localSize = Buffer.from(original);
  localSize.writeUInt32LE(2, 22);
  await assert.rejects(E.inspectDocx(new Blob([localSize])), /DOCX không hợp lệ/);
  const extraOverflow = Buffer.from(original);
  extraOverflow.writeUInt16LE(65535, 28);
  await assert.rejects(E.inspectDocx(new Blob([extraOverflow])), /DOCX không hợp lệ/);
});

test('DOCX fails clearly when the browser cannot provide bounded native inflation', async () => {
  const context = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../engine.js'), 'utf8'), context);
  await assert.rejects(context.window.ExamEngine.inspectDocx(docxArchive(10, { compression: 8 })), /cập nhật Chrome hoặc Edge/);
});

test('A standard compressed Word document passes preflight and extracts Vietnamese text', async () => {
  const { deflateRawSync, crc32 } = require('node:zlib');
  const files = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Đề toán V-SAT</w:t></w:r></w:p></w:body></w:document>',
  };
  const locals = [], directory = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const filename = Buffer.from(name), content = Buffer.from(text), compressed = deflateRawSync(content);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc32(content), 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(content.length, 22);
    local.writeUInt16LE(filename.length, 26);
    const row = Buffer.alloc(46);
    row.writeUInt32LE(0x02014b50);
    row.writeUInt16LE(20, 4);
    row.writeUInt16LE(20, 6);
    row.writeUInt16LE(8, 10);
    row.writeUInt32LE(crc32(content), 16);
    row.writeUInt32LE(compressed.length, 20);
    row.writeUInt32LE(content.length, 24);
    row.writeUInt16LE(filename.length, 28);
    row.writeUInt32LE(offset, 42);
    locals.push(local, filename, compressed);
    directory.push(row, filename);
    offset += local.length + filename.length + compressed.length;
  }
  const table = Buffer.concat(directory), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(3, 8);
  end.writeUInt16LE(3, 10);
  end.writeUInt32LE(table.length, 12);
  end.writeUInt32LE(offset, 16);
  const file = new Blob([...locals, table, end]);
  await E.inspectDocx(file);
  const extracted = await require('../assets/mammoth.js').extractRawText({ arrayBuffer: await file.arrayBuffer() });
  assert.equal(extracted.value.trim(), 'Đề toán V-SAT');
});

function importScreen(file, engine = E, mammoth) {
  const source = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
  const start = source.indexOf('  async function parseFile(file) {');
  const end = source.indexOf('\n  function noKeyResult()', start);
  assert.ok(start >= 0 && end > start);
  const state = { error: '', edited: false };
  const context = vm.createContext({
    E: engine, file, uploadVersion: 0, window: { mammoth }, mammoth,
    $: () => ({}), formError: message => { state.error = message; },
    editFile: () => { state.edited = true; }, draft: null, pdfDraft: null,
  });
  vm.runInContext(source.slice(start, end), context);
  return { context, state };
}

test('Upload flow enforces file and extracted Word limits before parsing an exam', async () => {
  for (const extension of ['txt', 'json', 'docx', 'pdf']) {
    let read = false;
    const screen = importScreen({
      name: 'large.' + extension,
      size: (extension === 'pdf' ? E.importLimits.pdfBytes : E.importLimits.documentBytes) + 1,
      text() { read = true; throw Error(); }, arrayBuffer() { read = true; throw Error(); },
      slice() { read = true; throw Error(); },
    });
    await vm.runInContext('parseFile(file)', screen.context);
    assert.match(screen.state.error, /MiB/);
    assert.equal(screen.state.edited, false);
    assert.equal(read, false);
  }
  let parsed = false;
  const engine = { ...E, inspectDocx: async () => {}, parseFileText() { parsed = true; throw Error(); } };
  const screen = importScreen({ name: 'expanded.docx', size: 100, arrayBuffer: async () => new ArrayBuffer(1) },
    engine, { extractRawText: async () => ({ value: 'a'.repeat(E.importLimits.examTextChars + 1) }) });
  await vm.runInContext('parseFile(file)', screen.context);
  assert.match(screen.state.error, /Word.*2 triệu ký tự/);
  assert.equal(parsed, false);
});

function pdfRuntime(pages = 1) {
  const state = { reads: 0, destroyed: 0 };
  const window = {
    pdfjsWorker: {},
    pdfjsLib: { getDocument() { return {
      promise: Promise.resolve({ numPages: pages, getPage() { state.reads++; return Promise.resolve({}); } }),
      destroy() { state.destroyed++; return Promise.resolve(); },
    }; } },
  };
  const context = vm.createContext({ window, ArrayBuffer, Uint8Array });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../pdf-view.js'), 'utf8'), context);
  return { api: window.PdfView, state };
}

test('PDF entrypoints reject oversized blobs before reading and limit page counts', async () => {
  const regular = pdfRuntime(2000);
  assert.equal(await regular.api.inspect(new Blob(['%PDF-test'])), 2000);
  assert.equal(regular.state.reads, 1);
  assert.equal(regular.state.destroyed, 1);
  let read = false;
  await assert.rejects(regular.api.inspect({ size: 100 * 1024 * 1024 + 1, arrayBuffer() { read = true; throw Error(); } }), /100 MiB/);
  assert.equal(read, false);
  const oversized = pdfRuntime(2001);
  await assert.rejects(oversized.api.inspect(new Blob(['%PDF-test'])), /2.000 trang/);
  assert.equal(oversized.state.reads, 0);
  assert.equal(oversized.state.destroyed, 1);
});
