'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildPublic, readPublic } = require('../../../private-admin/build-public.cjs');
const { verifyScripts } = require('../../../private-admin/script-policy.cjs');

function temporary(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'thithu-public-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}
test('Public release contains only web assets with exact-byte script protection', t => {
  const report = buildPublic({ destination: temporary(t) });
  const root = path.join(report.site, 'thi-thu-vsat');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.equal(verifyScripts(html, name => fs.readFileSync(path.join(root, name))), true);
  assert.ok(report.scripts > 30);
  for (const row of report.files) assert.doesNotMatch(row.name, /(?:^|\/)(?:tools|tests|node_modules|\.git)\/|\.(?:map|cjs|env|key)$/i);
  assert.equal(fs.existsSync(path.join(root, 'tools')), false);
  assert.equal(fs.existsSync(path.join(root, 'tests')), false);
  assert.equal(fs.existsSync(path.join(root, 'README.md')), false);
  const sourceRoot = path.resolve(__dirname, '..');
  assert.equal(fs.existsSync(path.join(sourceRoot, 'tools')), false, 'Administrator programs must remain outside public source');
  assert.equal(fs.existsSync(path.resolve(sourceRoot, '..', 'ThiThu-QuanTri.html')), false, 'Administrator fallback must remain outside public source');
  for (const row of report.files) {
    assert.ok(!row.name.includes('/private-admin/'));
    assert.ok(!['.cmd', '.bat', '.ps1', '.zip'].includes(path.extname(row.name).toLowerCase()));
  }
  const videoLibrary = fs.readFileSync(path.join(root, 'lesson-library.js'), 'utf8');
  assert.ok(!videoLibrary.includes('tools/ThiThu-QuanTri.zip'));
  assert.ok(!videoLibrary.includes('tools/ThiThu-Dang-Video.zip'));
  for (const name of ['pdfjsWorker.js', 'pdfjsLib.js', 'mammoth.js']) {
    assert.ok(html.indexOf('src="assets/' + name + '"') < html.indexOf('src="pdf-view.js'));
  }
  const altered = name => name === 'login.js' ? Buffer.from('window.altered = true;') : fs.readFileSync(path.join(root, name));
  assert.throws(() => verifyScripts(html, altered), /integrity mismatch/i);
  const archive = fs.readFileSync(report.archivePath);
  assert.equal(archive.readUInt32LE(0), 0x04034b50);
  assert.ok(archive.includes(Buffer.from('thi-thu-vsat/index.html')));
  assert.ok(archive.includes(Buffer.from('.nojekyll')));
});
test('Public reader refuses traversal and symbolic links', t => {
  const root = temporary(t);
  fs.writeFileSync(path.join(root, 'login.js'), 'valid');
  assert.throws(() => readPublic(root, '../login.js'));
  assert.throws(() => readPublic(root, 'tools/private.cjs'));
  fs.unlinkSync(path.join(root, 'login.js'));
  const outside = temporary(t);
  fs.writeFileSync(path.join(outside, 'private.js'), 'private');
  try { fs.symlinkSync(path.join(outside, 'private.js'), path.join(root, 'login.js')); }
  catch (error) {
    if (error.code !== 'EPERM' || process.platform !== 'win32') throw error;
    // Directory junctions need no administrator privilege on Windows.
    fs.writeFileSync(path.join(outside, 'icons.js'), 'private');
    fs.symlinkSync(outside, path.join(root, 'assets'), 'junction');
    assert.throws(() => readPublic(root, 'assets/icons.js'), /link/i);
    return;
  }
  assert.throws(() => readPublic(root, 'login.js'), /link/i);
});
