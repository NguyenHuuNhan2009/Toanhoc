// All private material used by these tests is ephemeral and unrelated to the deployed site.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const createAccess = require('../access.js');
const context = {
  crypto,
  structuredClone,
  TextEncoder,
  TextDecoder,
  Uint8Array,
  ArrayBuffer,
  CryptoKey,
  Date,
  atob,
  btoa,
};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../assets/jose.min.js'), 'utf8'), context);
const lib = context.ExamJOSE;
async function fixture() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  const site = crypto.randomUUID(),
    publicKey = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const bank = crypto.getRandomValues(new Uint8Array(32));
  const owner = {
    format: 'thithu-owner-v1',
    site,
    signing: await crypto.subtle.exportKey('jwk', pair.privateKey),
    bankKey: lib.base64url.encode(bank),
    rosterKey: lib.base64url.encode(crypto.getRandomValues(new Uint8Array(32))),
  };
  const exam = await new lib.CompactEncrypt(new TextEncoder().encode(JSON.stringify({ title: 'Bài mẫu' })))
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM', typ: 'thithu-test', kid: site })
    .encrypt(bank);
  const vault = { site, publicKey, parts: { test: exam } };
  const auth = createAccess(lib, vault);
  const { account: admin } = await auth.owner(JSON.stringify(owner));
  return { admin, auth, owner, vault, pair };
}
test('Only the matching owner can open the admin view and issue credentials', async () => {
  const { auth, owner, admin } = await fixture(),
    other = await fixture();
  assert.equal(admin.admin, true);
  await assert.rejects(auth.owner('{}'), /không hợp lệ/);
  await assert.rejects(
    auth.owner(JSON.stringify({ ...owner, signing: other.owner.signing })),
    /không hợp lệ/,
  );
  await assert.rejects(
    auth.owner(JSON.stringify({ ...owner, bankKey: other.owner.bankKey })),
    /không hợp lệ/,
  );
  await assert.rejects(admin.issue('<b>Hai</b>', 30), /Tên học sinh/);
  await assert.rejects(admin.issue('Hải', 0), /thời hạn/);
});
test('Each name and code must match. Renewal keeps the learner ID and other students stay separate', async () => {
  const { auth, admin } = await fixture();
  const a = await admin.issue(' Nguyễn  Mỹ Linh ', 7),
    another = await admin.issue('Nguyễn Mỹ Linh', 1);
  const renewed = await admin.issue(a.name, 90, a.id);
  const { account, papers } = await auth.student('nguyễn mỹ linh'.normalize('NFD'), a.code);
  assert.equal(account.admin, false);
  assert.equal(account.issue, undefined);
  assert.equal(account.id, a.id);
  assert.equal(papers.test.title, 'Bài mẫu');
  assert.equal(account.name, 'Nguyễn Mỹ Linh');
  assert.notEqual(a.id, another.id);
  assert.notEqual(a.code, renewed.code);
  assert.equal((await auth.student(a.name, renewed.code)).account.id, a.id);
  assert.equal(renewed.expires - renewed.issued, 90 * 86400000);
  await assert.rejects(auth.student('Linh', a.code), /chưa đúng/);
  await assert.rejects(auth.student(a.name, a.code.slice(0, -12)), /chưa đúng/);
  await assert.rejects(auth.student('', a.code), /Nhập tên/);
  await assert.rejects(auth.student(a.name, ''), /nhập mã/);
});
test('Expired credentials fail before opening any exam', async () => {
  const { auth, owner, pair } = await fixture();
  const old = await new lib.SignJWT({ name: 'Minh', bank: owner.bankKey })
    .setProtectedHeader({ alg: 'ES256', typ: 'thithu-student+jwt' })
    .setIssuer('urn:thithu:' + owner.site)
    .setAudience('thithu-vsat')
    .setSubject(crypto.randomUUID())
    .setJti(crypto.randomUUID())
    .setIssuedAt(1000)
    .setExpirationTime(2000)
    .sign(pair.privateKey);
  await assert.rejects(auth.student('Minh', old), /hết hạn/);
});
test('The local roster is encrypted, recoverable and isolated across installations', async () => {
  const { admin, auth } = await fixture();
  const item = await admin.issue('Trần Vân Anh', 30);
  const saved = await admin.sealRoster([item]);
  assert.ok(!saved.includes(item.name) && !saved.includes(item.code));
  const [row] = await admin.openRoster(saved);
  assert.equal(row.id, item.id);
  assert.equal((await auth.student(row.name, row.code)).account.id, item.id);
  await assert.rejects((await fixture()).admin.openRoster(saved));
});
