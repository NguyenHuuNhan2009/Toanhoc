'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { assertPublicContent, assertPublicPath } = require('../../../private-admin/public-safety.cjs');

test('Public paths accept the runtime and reject tools, credentials, maps and path aliases', () => {
  for (const name of ['index.html', 'app.js', 'assets/pdfjsWorker.js', 'assets/LICENSE-jose.txt',
    'assets/fonts/KaTeX_Main-Regular.woff2', 'mau/De-mau.json', 'videos/catalog.json',
    'videos/ham-hop-tham-so-m.mp4', 'videos/12345678-1234-1234-1234-123456789012-part-00001.bin'])
    assert.equal(assertPublicPath(name), name);
  for (const name of ['', '.git/config', '.env', 'assets/.env', 'tools/ThiThu-QuanTri.zip',
    'tests/test-access.cjs', 'build.cjs', 'app.js.map', 'node_modules/library/index.js',
    'private.json', 'Khoa-admin-ThiThu.json', 'thithu-owner.json', 'videos/owner.json',
    '../index.html', '/index.html', 'assets/../app.js', 'assets//mark.svg',
    'assets\\mark.svg', 'index.html?x', 'index.html#x', 'index.html:secret', 'videos/%2eenv.mp4',
    'assets/fonts/.hidden.woff2', 'assets/fonts/arbitrary.js', 'videos/surprise.html'])
    assert.throws(() => assertPublicPath(name), /Refusing public file/);
});

test('Secret scanning identifies PEM and GitHub credentials without disclosing values', () => {
  const values = [
    ['-----BEGIN ' + 'PRIVATE KEY-----\nredacted', 'PEM private key'],
    ['-----BEGIN ' + 'OPENSSH PRIVATE KEY-----\nredacted', 'PEM private key'],
    ['gh' + 'p_' + 'a'.repeat(36), 'GitHub credential'],
    ['gh' + 'o_' + 'b'.repeat(36), 'GitHub credential'],
    ['github_' + 'pat_' + 'c'.repeat(82), 'GitHub credential'],
  ];
  for (const [secret, category] of values) {
    assert.throws(() => assertPublicContent('app.js', Buffer.from('prefix ' + secret + ' suffix')), error => {
      assert.match(error.message, /app\.js/);
      assert.ok(error.message.includes(category));
      assert.ok(!error.message.includes(secret));
      return true;
    });
  }
});

test('Owner JSON and embedded private material are refused while public JWKs remain allowed', () => {
  const secret = 'a'.repeat(43);
  for (const value of [
    JSON.stringify({ format: 'thithu-owner-v1', signing: { kty: 'EC', d: secret } }),
    JSON.stringify({ key: { kty: 'RSA', d: 'x' } }),
    JSON.stringify({ rosterKey: secret }), JSON.stringify({ bankKey: secret }),
    'window.owner = {bankKey: "' + secret + '"};',
    'const key = {kty: "EC", d: "' + secret + '"};',
    '<script type="application/json">' + JSON.stringify({ bankKey: secret }) + '</script>',
    '<script type="application/json">{"roster\\u004bey":"' + secret + '"}</script>',
  ]) assert.throws(() => assertPublicContent('data.js', value), /owner credential|private JWK/);
  const publicJwk = JSON.stringify({ kty: 'EC', crv: 'P-256', x: secret, y: secret });
  assert.equal(assertPublicContent('data.js', publicJwk), publicJwk);
  assert.doesNotThrow(() => assertPublicContent('source.js', 'const bank = key.bankKey; const roster = decode(key.rosterKey);'));
});

test('Obvious environment and configuration credentials are blocked without rejecting examples', () => {
  for (const value of ['GITHUB_TOKEN=local-secret-value', 'export API_KEY=local-secret-value',
    'DB_PASSWORD="local-secret-value"', '{"client_secret":"local-secret-value"}',
    '{"password":"local-secret-value"}', 'const config = {apiKey: "local-secret-value"};',
    '{"pass\\u0077ord":"local-secret-value"}'])
    assert.throws(() => assertPublicContent('config.txt', value), /configuration credential/);
  for (const value of ['API_KEY=', 'API_KEY=""', 'API_KEY=YOUR_KEY_HERE',
    'PASSWORD=change-me', 'API_KEY=$' + '{API_KEY}', '{"password":"<your password>"}',
    'const key = process.env.API_KEY;', '{"publicKey":"public-configuration-value"}'])
    assert.doesNotThrow(() => assertPublicContent('example.txt', value));
});

test('Existing public sources with key handling and encrypted data do not trigger the secret scanner', () => {
  const root = path.resolve(__dirname, '..');
  for (const name of ['access.js', 'registry.js', 'data.js', 'login.js', 'admin.js', 'assets/jose.min.js'])
    assert.doesNotThrow(() => assertPublicContent(name, fs.readFileSync(path.join(root, name))));
});
