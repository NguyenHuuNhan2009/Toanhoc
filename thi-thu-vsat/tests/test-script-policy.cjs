'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { protectScripts, verifyScripts } = require('../../../private-admin/script-policy.cjs');
const root = path.resolve(__dirname, '..');
const page = (scripts = '<script src="assets/first.js?v=1"></script><script defer src="second.js"></script>') =>
  `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; script-src-elem *; img-src 'self' data:"></head><body>${scripts}</body></html>`;
const sources = new Map([
  ['assets/first.js', Buffer.from('// Tiếng Việt\r\nwindow.first = 1;\r\n')],
  ['second.js', Buffer.from('window.second = 2;\n')],
]);
const read = file => { assert.ok(sources.has(file), 'Unexpected script read: ' + file); return sources.get(file); };

test('Public output pins exact script bytes with SRI and a strict CSP hash allowlist', () => {
  const html = protectScripts(page(), read);
  assert.equal(verifyScripts(html, read), true);
  for (const source of sources.values()) {
    const integrity = 'sha256-' + createHash('sha256').update(source).digest('base64');
    assert.ok(html.includes('integrity="' + integrity + '"'));
    assert.ok(html.includes("'" + integrity + "'"));
  }
  assert.equal((html.match(/crossorigin="anonymous"/g) || []).length, 2);
  assert.match(html, /<script defer src="second.js"/);
  assert.match(html, /img-src 'self' data:/);
  assert.doesNotMatch(html, /script-src-elem|unsafe-inline|unsafe-eval/);
  assert.doesNotMatch(html, /script-src [^;"]*'self'/);
  assert.match(html, /script-src-attr 'none'/);
  assert.equal(protectScripts(html, read), html, 'Refreshing unchanged bytes is deterministic');
});

test('A changed byte, a line-ending change, or downgraded script metadata fails verification', () => {
  const html = protectScripts(page(), read);
  assert.throws(() => verifyScripts(html, file => Buffer.concat([read(file), Buffer.from(' ')])), /integrity mismatch/);
  assert.throws(() => verifyScripts(html, file => read(file).toString().replaceAll('\r\n', '\n')), /integrity mismatch/);
  assert.throws(() => verifyScripts(html.replace(/integrity="[^"]+"/, 'integrity="sha256-invalid"'), read), /integrity mismatch/);
  assert.throws(() => verifyScripts(html.replace('crossorigin="anonymous"', 'crossorigin="use-credentials"'), read), /CORS mode/);
  assert.throws(() => verifyScripts(html.replace('script-src ', "script-src 'self' "), read), /exact script hashes/);
  assert.throws(() => verifyScripts(html.replace('script-src ', 'script-src-elem *; script-src '), read), /exact script hashes/);
  assert.throws(() => verifyScripts(html.replace("script-src-attr 'none'", "script-src-attr 'unsafe-inline'"), read), /exact script hashes/);
});

test('Unsafe script paths, external links, duplicate attributes and inline executable code are rejected before reads', () => {
  for (const source of ['https://example.test/script.js', '//example.test/script.js', '/script.js', '../script.js', 'assets/../script.js', './script.js', 'assets\\script.js', 'assets/%2e%2e/script.js', 'script.js#fragment', 'script.js?x=1&amp;y=2', 'data:text/javascript,alert(1)']) {
    let called = false;
    assert.throws(() => protectScripts(page('<script src="' + source + '"></script>'), () => { called = true; return ''; }), /safe relative/);
    assert.equal(called, false);
  }
  assert.throws(() => protectScripts(page('<script src="second.js" src="other.js"></script>'), read), /Duplicate/);
  assert.throws(() => protectScripts(page('<script src="second.js" onload="run()"></script>'), read), /Unexpected/);
  assert.throws(() => protectScripts(page('<script>window.first = 1;</script>'), read), /inline scripts/);
  assert.throws(() => protectScripts(page('<script src="second.js">window.first = 1;</script>'), read), /inline code/);
  assert.throws(() => protectScripts(page('<script src="second.js">'), read), /Malformed script/);
  const withData = page('<script type="application/json" id="config">{"test":true}</script><script src="second.js"></script>');
  assert.equal(verifyScripts(protectScripts(withData, read), read), true);
});

test('Missing or ambiguous CSP policies cannot produce a purported protected release', () => {
  assert.throws(() => protectScripts('<script src="second.js"></script>', read), /Exactly one/);
  const two = page().replace('</head>', '<meta http-equiv="Content-Security-Policy" content="script-src *"></head>');
  assert.throws(() => protectScripts(two, read), /Exactly one/);
  const repeated = page().replace('script-src-elem *', 'script-src *');
  assert.throws(() => protectScripts(repeated, read), /duplicate Content-Security/);
});

test('All current public source scripts survive protection in order with their bytes verified', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const fromDisk = file => fs.readFileSync(path.join(root, file));
  const protectedHtml = protectScripts(html, fromDisk);
  const scripts = value => [...value.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(([, src]) => src);
  assert.deepEqual(scripts(protectedHtml), scripts(html));
  assert.equal(verifyScripts(protectedHtml, fromDisk), true);
  assert.ok(scripts(protectedHtml).some(src => src.split('?')[0] === 'login.js'));
});

test('CLI refreshes and checks an explicit build directory and detects later tampering', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'thithu-script-policy-'));
  t.after(() => fs.rmSync(directory, { recursive:true, force:true }));
  fs.mkdirSync(path.join(directory, 'assets'));
  for (const [file, source] of sources) fs.writeFileSync(path.join(directory, file), source);
  const target = path.join(directory, 'index.html');
  fs.writeFileSync(target, page());
  const cli = path.resolve(__dirname, '../../../private-admin/script-policy.cjs');
  const invoke = args => spawnSync(process.execPath, [cli, ...args], { encoding:'utf8' });
  assert.equal(invoke([target]).status, 0);
  assert.equal(invoke(['--check', target]).status, 0);
  fs.appendFileSync(path.join(directory, 'second.js'), '\nwindow.changed = true;');
  const result = invoke(['--check', target]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Script integrity mismatch: second.js/);
});
