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
// Every test uses a synthetic vault and a private, in-memory directory.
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
  const registry = { content: '', read: async () => registry.content };
  const device = () => createAccess(lib, vault, registry);
  const auth = device();
  const { account: admin } = await auth.owner(JSON.stringify(owner));
  registry.content = (await admin.initialize()).content;
  const write = async (prior, next) => {
    registry.content = (await admin.plan(await admin.directory(), prior, next)).content;
  };
  const legacy = async (name, id, issued = Math.floor(Date.now() / 1000), expires = issued + 3600) => {
    const code = await new lib.SignJWT({ name, bank: owner.bankKey })
      .setProtectedHeader({ alg: 'ES256', typ: 'thithu-student+jwt' })
      .setIssuer('urn:thithu:' + owner.site)
      .setAudience('thithu-vsat')
      .setSubject(id)
      .setJti(crypto.randomUUID())
      .setIssuedAt(issued)
      .setExpirationTime(expires)
      .sign(pair.privateKey);
    return { name, id, code, issued: issued * 1000, expires: expires * 1000 };
  };
  return { admin, auth, owner, vault, pair, device, registry, write, legacy };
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
test('Only a published code works, with case, whitespace and optional hyphens normalized', async () => {
  const { auth, admin, write, registry, owner } = await fixture();
  const a = await admin.issue(' Nguyễn  Mỹ Linh ', 7);
  assert.match(a.code, /^[A-HJ-NP-Z2-9]{4}(?:-[A-HJ-NP-Z2-9]{4}){2}$/);
  await assert.rejects(auth.student(a.name, a.code), /chưa đúng/);
  await write(null, a);
  for (const secret of [
    a.id,
    a.code,
    a.code.replaceAll('-', ''),
    a.name,
    owner.signing.d,
    owner.bankKey,
    owner.rosterKey,
  ])
    assert.ok(!registry.content.includes(secret));
  const { account, papers } = await auth.student(
    'nguyễn mỹ linh'.normalize('NFD'),
    a.code.toLowerCase().replaceAll('-', ' '),
  );
  assert.equal(account.admin, false);
  assert.equal(account.issue, undefined);
  assert.equal(account.id, a.id);
  assert.equal(papers.test.title, 'Bài mẫu');
  assert.equal(account.name, 'Nguyễn Mỹ Linh');
  assert.equal(a.expires - a.issued, 7 * 86400000);
  await assert.rejects(auth.student('Linh', a.code), /chưa đúng/);
  await assert.rejects(auth.student(a.name, a.code.slice(0, -1)), /chưa đúng/);
  await assert.rejects(auth.student('', a.code), /Nhập tên/);
  await assert.rejects(auth.student(a.name, ''), /nhập mã/);
});
test('Cancellation locks other devices and active sessions without affecting a namesake or reviving old codes', async () => {
  const { admin, device, write } = await fixture();
  const a = await admin.issue('Hà Vy', 30),
    b = await admin.issue('Hà Vy', 30);
  await write(null, a);
  await write(null, b);
  const other = device(),
    live = (await other.student(a.name, a.code)).account;
  const unaffected = (await other.student(b.name, b.code)).account;
  const backup = await admin.sealRoster([a, b]);
  await write(a, null);
  await assert.rejects(live.recheck(), /bị hủy/);
  await assert.rejects(device().student(a.name, a.code), /bị hủy/);
  await unaffected.recheck();
  const current = await admin.directory(),
    cancelled = current.entries.find((r) => r.id === a.id);
  assert.ok(cancelled.revoked);
  assert.equal(cancelled.code, '');
  assert.ok(!current.active[a.index]);
  await assert.rejects(admin.plan(current, (await admin.readRoster(backup))[0], null), /thay đổi/);
  const renewed = await admin.issue(a.name, 90, a.id);
  await write(cancelled, renewed);
  assert.equal((await device().student(a.name, renewed.code)).account.id, a.id);
  await assert.rejects(device().student(a.name, a.code), /bị hủy/);
  const replacement = await admin.issue(a.name, 7, a.id);
  await write(renewed, replacement);
  await assert.rejects(device().student(a.name, renewed.code), /bị hủy/);
  await unaffected.recheck();
});
test('Old signed codes, including earlier renewals of one ID, stop working when cancelled or replaced', async () => {
  const { device, write, admin, legacy } = await fixture();
  const a = await legacy('Hải', crypto.randomUUID()),
    b = await legacy(a.name, a.id);
  const live = (await device().student(a.name, a.code)).account;
  await write(b, null);
  await assert.rejects(live.recheck(), /bị hủy/);
  await assert.rejects(device().student(b.name, b.code), /bị hủy/);
  const c = await legacy('Hải', crypto.randomUUID()),
    next = await admin.issue(c.name, 30, c.id);
  await write(c, next);
  await assert.rejects(device().student(c.name, c.code), /bị hủy/);
  assert.equal((await device().student(c.name, next.code)).account.id, c.id);
});
test('Expired credentials, private data from another site, unavailable state, malformed registry and rollbacks fail closed', async () => {
  const { auth, registry, admin, legacy, write } = await fixture();
  const old = await legacy('Minh', crypto.randomUUID(), 1000, 2000);
  await assert.rejects(auth.student(old.name, old.code), /hết hạn/);
  const item = await admin.issue('Trần Vân Anh', 30),
    first = registry.content;
  await write(null, item);
  const saved = await admin.sealRoster([item]);
  assert.ok(!saved.includes(item.name) && !saved.includes(item.code));
  assert.equal((await admin.readRoster(saved))[0].id, item.id);
  const other = await fixture();
  await assert.rejects(other.admin.openRoster(saved));
  const live = (await auth.student(item.name, item.code)).account;
  const original = registry.content;
  for (const bad of [
    null,
    first,
    other.registry.content,
    original.replace('active', 'other'),
    original.split('\n')[1],
    original + 'bad',
  ]) {
    registry.content = bad;
    await assert.rejects(live.recheck(), (e) => e.code === 'UNAVAILABLE');
    await assert.rejects(admin.directory(), (e) => e.code === 'UNAVAILABLE');
  }
  registry.content = original;
  await live.recheck();
  const now = Date.now;
  try {
    Date.now = () => item.expires + 1;
    await assert.rejects(auth.student(item.name, item.code), /hết hạn/);
  } finally {
    Date.now = now;
  }
});
test('One signed batch publishes a whole class and revoking a single learner leaves classmates and labels intact', async () => {
  const { admin, registry, device, write } = await fixture();
  const rows = await Promise.all(
    ['Bảo An', 'Khánh Vy', 'Hồng Hà'].map((n) => admin.issue(n, 30, null, 'Lớp thử 12A')),
  );
  const before = await admin.directory();
  const snapshot = await admin.planBatch(before, rows);
  assert.equal(snapshot.revision, before.revision + 1);
  assert.equal((await admin.directory()).entries.length, 0);
  for (const r of rows) {
    assert.ok(
      !snapshot.content.includes(r.code) &&
        !snapshot.content.includes(r.group) &&
        !snapshot.content.includes(r.name),
    );
  }
  await assert.rejects(admin.planBatch(before, [rows[0], rows[0]]), /thay đổi/);
  await assert.rejects(admin.planBatch(before, []), /thay đổi/);
  registry.content = snapshot.content;
  const after = await admin.directory();
  assert.equal(after.entries.length, 3);
  assert.ok(after.entries.every((r) => r.group === 'Lớp thử 12A'));
  await assert.rejects(admin.planBatch(after, [rows[0]]), /thay đổi/);
  const sessions = await Promise.all(rows.map((row) => device().student(row.name, row.code)));
  await write(rows[1], null);
  await sessions[0].account.recheck();
  await sessions[2].account.recheck();
  await assert.rejects(sessions[1].account.recheck(), /bị hủy/);
  assert.equal((await admin.directory()).entries.find((r) => r.id === rows[1].id).group, rows[1].group);
});
test('Editing class metadata retains the same login, expiry and learner ID across devices and detects a stale edit', async () => {
  const { admin, registry, device, write } = await fixture();
  const row = await admin.issue('Đăng Khoa', 30);
  await write(null, row);
  const original = await admin.directory();
  const member = (await device().student(row.name, row.code)).account;
  registry.content = (await admin.changeGroup(original, row, '12A7')).content;
  const updated = await admin.directory();
  assert.equal(updated.entries[0].group, '12A7');
  assert.equal(updated.active[row.index], original.active[row.index]);
  assert.ok(!registry.content.includes('Đăng Khoa'));
  await member.recheck();
  const second = (await device().student(row.name, row.code)).account;
  assert.equal(member.id, second.id);
  assert.equal(member.expires, second.expires);
  await assert.rejects(admin.changeGroup(updated, row, '12C1'), /thay đổi/);
  await assert.rejects(admin.changeGroup(updated, updated.entries[0], '<tag>'), /Tên lớp/);
});
