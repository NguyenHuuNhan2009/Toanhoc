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
test('Stale successful reads yield to a newer verified revision for an owner and a first-time login', async () => {
  const { admin, registry, device, write } = await fixture();
  const first = registry.content;
  const entry = await admin.issue('Thử đồng bộ', 7);
  await write(null, entry);
  const second = registry.content;
  let head = second, calls = 0;
  registry.read = async () => first;
  registry.readHead = async (header) => {
    calls++;
    return head.startsWith(header + '\n') ? header : head;
  };
  const changed = await admin.directory({ minimum: 2 });
  assert.equal(changed.revision, 2);
  assert.equal(calls, 1);
  const live = (await device().student(entry.name, entry.code)).account;
  assert.equal(live.id, entry.id);
  await live.recheck();
  const revoke = await admin.plan(changed, entry, null);
  head = revoke.content;
  registry.read = async () => second;
  await assert.rejects(device().student(entry.name, entry.code), { code: 'REVOKED' });
  assert.equal((await admin.directory({ minimum: 3 })).entries[0].code, '');
  head = second;
  await assert.rejects(admin.directory(), { code: 'UNAVAILABLE' });
  head = revoke.content;
  assert.equal((await admin.directory()).revision, 3);
  registry.read = async () => revoke.content;
  head = second;
  assert.equal((await admin.directory({ fresh: true })).revision, 3);
});
test('Read conflicts, damaged independent snapshots, and replayed older copies cannot bypass verification', async () => {
  const { admin, registry, device } = await fixture();
  const base = await admin.directory();
  const one = await admin.issue('Thử một', 30);
  const two = await admin.issue('Thử hai', 30);
  const left = await admin.plan(base, null, one);
  const right = await admin.plan(base, null, two);
  registry.read = async () => left.content;
  registry.readHead = async () => right.content;
  await assert.rejects(admin.directory({ fresh: true }), { code: 'UNAVAILABLE' });
  registry.readHead = async () => right.content.replace('roster', 'corrupt');
  await assert.rejects(device().student(one.name, one.code), { code: 'UNAVAILABLE' });
  registry.readHead = async () => { throw Error('offline'); };
  assert.equal((await admin.directory({ fresh: true })).id, left.id);
  registry.read = async () => registry.content;
  await assert.rejects(admin.directory(), { code: 'UNAVAILABLE' });
  registry.read = async () => { throw Error('offline'); };
  registry.readHead = async () => left.content;
  assert.equal((await admin.directory()).id, left.id);
  registry.readHead = async () => right.content;
  await assert.rejects(admin.directory(), { code: 'UNAVAILABLE' });
});
test('Only this owner can reopen an encrypted pending update and it cannot be used as a roster', async () => {
  const { admin } = await fixture();
  const item = await admin.issue('Học sinh chờ', 7);
  const pending = { ...await admin.plan(await admin.directory(), null, item), name: item.name, phase: 'sent' };
  const box = await admin.sealPending(pending);
  assert.ok(!box.includes(item.name) && !box.includes(item.code) && !box.includes(pending.id));
  assert.equal((await admin.openPending(box)).id, pending.id);
  await assert.rejects(admin.readRoster(box));
  await assert.rejects((await fixture()).admin.openPending(box));
});
function fakeGithub(fetch) {
  const scope = {window:{},fetch,crypto,TextEncoder,TextDecoder,AbortController,setTimeout,clearTimeout};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../registry.js'),'utf8'),scope);
  return scope.window.createExamSync();
}
test('HTTP 200 with old signed data triggers a pinned read, without any learner data in the URL',async()=>{
  const {admin,registry,vault,owner,write}=await fixture();
  const before=registry.content;
  const row=await admin.issue('Mã thử',30);
  await write(null,row);
  const requests=[];
  const commit='a'.repeat(40);
  const sync=fakeGithub(async (url,opts)=>{
    assert.equal(opts.cache,'no-store');assert.equal(opts.credentials,'omit');
    assert.equal(opts.redirect,'error');assert.equal(opts.referrerPolicy,'no-referrer');
    assert.equal(opts.body,undefined);requests.push(new URL(url));
    if(url.includes('/git/ref/'))return Response.json({ref:'refs/heads/vsat-codes',object:{type:'commit',sha:commit}});
    return new Response(url.includes(commit)?registry.content:before);
  });
  const account=(await createAccess(lib,vault,sync).owner(JSON.stringify(owner))).account;
  assert.equal((await account.directory({minimum:2})).revision,2);
  assert.deepEqual(requests.map(u=>u.pathname),[
    '/NguyenHuuNhan2009/Toanhoc/vsat-codes/registry.txt',
    '/repos/NguyenHuuNhan2009/Toanhoc/git/ref/heads/vsat-codes',
    '/NguyenHuuNhan2009/Toanhoc/'+commit+'/registry.txt',
  ]);
  for(const url of requests){
    assert.ok([...url.searchParams.keys()].every(k=>k==='v'));
    for(const value of [row.name,row.id,row.code,row.index])assert.ok(!decodeURI(url.href).includes(value));
  }
  assert.equal(await sync.readHead(registry.content.split('\n')[0]),registry.content.split('\n')[0]);
});
test('Rate limits and unexpected refs use the fixed alternate branch URL, and large replies are rejected',async()=>{
  const calls=[];
  const sync=fakeGithub(async url=>{
    calls.push(url);
    if(url.includes('/git/ref/'))return new Response('',{status:429,headers:{'retry-after':'60'}});
    return new Response('alternate');
  });
  assert.equal(await sync.readHead(),'alternate');assert.equal(await sync.readHead(),'alternate');
  assert.equal(calls.filter(x=>x.includes('/git/ref/')).length,1);
  assert.equal(calls.filter(x=>x.includes('/refs/heads/vsat-codes/registry.txt?v=')).length,2);
  const rejected=[];
  const invalid=fakeGithub(async url=>{
    rejected.push(url);
    if(url.includes('/git/ref/'))return Response.json({ref:'refs/heads/main',object:{type:'commit',sha:'b'.repeat(40)}});
    return new Response('too large',{headers:{'Content-Length':'8388609'}});
  });
  await assert.rejects(invalid.readHead(),/kết nối/);
  assert.equal(rejected.length,2);assert.ok(!rejected.some(x=>x.includes('b'.repeat(40))));
});
