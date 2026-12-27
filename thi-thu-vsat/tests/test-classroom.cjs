const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../classroom.js');
test('Class imports retain Vietnamese names, skip duplicates including prior accounts and reject invalid rows', () => {
  const roster = [{ name: 'Lê Mai' }, { name: 'Hà', revoked: 123 }];
  const text = [
    ' Nguyễn    Mỹ Linh ',
    'NGUYỄN MỸ LINH'.normalize('NFD'),
    '',
    'LÊ MAI',
    'hà',
    'x'.repeat(61),
    '<b>Hải</b>',
    'Hải\t12A',
    'Trần Nhật',
  ].join('\r\n');
  const r = C.preview(text, roster);
  assert.deepEqual(r.names, ['Nguyễn Mỹ Linh', 'Trần Nhật']);
  assert.deepEqual(
    r.rows.map((r) => r.reason),
    ['', 'duplicate', 'existing', 'existing', 'invalid', 'invalid', 'invalid', ''],
  );
  assert.equal(r.skipped, 6);
  assert.equal(C.label('  12A   2 '), '12A 2');
  assert.throws(() => C.label('x'.repeat(41)));
  assert.equal(C.preview(Array.from({ length: 61 }, (_, i) => 'An ' + i).join('\n'), []).tooMany, true);
});
test('A live code has at most seven days left in the expiring group', () => {
  const now = 10000,
    week = 7 * 86400000;
  assert.equal(C.state({ expires: now + week + 1 }, true, now), 'active');
  assert.equal(C.state({ expires: now + week }, true, now), 'soon');
  assert.equal(C.state({ expires: now }, true, now), 'expired');
  assert.equal(C.state({ expires: now + 1 }, false, now), 'unknown');
  assert.equal(C.state({ expires: now - 1, revoked: 2 }, false, now), 'revoked');
});
test('Only a public paper or the library can be linked. Private names and codes are outside the URL', () => {
  const row = { code: 'fake-ticket', name: 'Lê Thu Hà', expires: Date.now() + 50000 };
  const invite = C.invitation(row, { code: 'lh02', title: 'Đề 02' }, 'ngày mai');
  assert.ok(invite.includes(row.name) && invite.includes(row.code));
  assert.equal(invite.split('\n')[1], 'https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=lh02');
  assert.match(C.invitation(row, { code: 'a&admin=1' }, 'mai').split('\n')[1], /\?kho=1$/);
  assert.throws(() => C.invitation({ ...row, revoked: 1 }));
});
