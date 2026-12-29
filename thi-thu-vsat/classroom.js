// Helpers for the owner's roster. Names and class labels stay inside the encrypted roster.
(function () {
  'use strict';
  const maxBatch = 60;
  const tidy = (value) =>
    typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/gu, ' ') : '';
  const key = (value) => tidy(value).toLowerCase();
  const valid = (value, n) => value.length <= n && !/[\u0000-\u001f\u007f<>]/u.test(value);
  function label(value) {
    const text = tidy(value);
    if (!valid(text, 40)) throw Error('Tên lớp tối đa 40 ký tự, không dùng dấu < hoặc >.');
    return text;
  }
  function preview(text, roster) {
    const present = new Set(roster.map((r) => key(r.name)));
    const seen = new Set();
    const rows = [];
    const names = [];
    for (const [i, line] of String(text)
      .split(/\r\n?|\n/)
      .entries()) {
      const name = tidy(line);
      if (!name) continue;
      const id = key(name);
      const reason =
        !valid(name, 60) || line.includes('\t')
          ? 'invalid'
          : present.has(id)
            ? 'existing'
            : seen.has(id)
              ? 'duplicate'
              : '';
      if (!reason) {
        seen.add(id);
        names.push(name);
      }
      rows.push({ line: i + 1, name, reason });
    }
    return { names, rows, tooMany: names.length > maxBatch, skipped: rows.length - names.length };
  }
  function state(r, verified, now = Date.now()) {
    if (r.revoked) return 'revoked';
    if (r.expires <= now) return 'expired';
    if (!verified) return 'unknown';
    return r.expires - now <= 7 * 86400000 ? 'soon' : 'active';
  }
  const base = 'https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/';
  function invitation(r, paper, expiry) {
    if (!r.code || r.revoked || r.expires <= Date.now()) throw Error('Mã không còn hiệu lực.');
    const dest = paper && /^(lh01|lh02|07|11|17|18|19|31|sca1|32|01)$/.test(paper.code) ? paper : null;
    return [
      'ThiThử V-SAT Toán · ' + (dest ? dest.title : 'Kho đề thi'),
      base + (dest ? '?de=' + dest.code : '?kho=1'),
      'Tên đăng nhập: ' + r.name,
      'Mã truy cập: ' + r.code,
      'Có hiệu lực đến ' + expiry + '.',
      'Em hãy giữ riêng mã này.',
    ].join('\n');
  }
  const api = Object.freeze({ preview, label, state, invitation, key, maxBatch });
  if (typeof window !== 'undefined') window.ExamClassroom = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})();
