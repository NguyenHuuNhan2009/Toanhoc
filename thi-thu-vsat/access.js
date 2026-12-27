// The public site has a verification key only. Private signing stays in the owner's browser.
(function () {
  'use strict';
  const encoder = new TextEncoder(),
    decoder = new TextDecoder();
  const nameOf = (s) => (typeof s === 'string' ? s.normalize('NFC').trim().replace(/\s+/gu, ' ') : '');
  const validName = (name) => name.length > 0 && name.length <= 60 && !/[\u0000-\u001f\u007f<>]/u.test(name);
  const audience = 'thithu-vsat';
  const seconds = () => Math.floor(Date.now() / 1000);
  function createAccess(lib, vault) {
    const publicKey = lib.importJWK(vault.publicKey, 'ES256');
    const issuer = 'urn:thithu:' + vault.site;
    const algorithms = { keyManagementAlgorithms: ['dir'], contentEncryptionAlgorithms: ['A256GCM'] };
    async function openBox(cipher, secret, kind) {
      const box = await lib.compactDecrypt(cipher, secret, algorithms);
      if (box.protectedHeader.kid !== vault.site || box.protectedHeader.typ !== 'thithu-' + kind)
        throw Error('Sai bộ dữ liệu.');
      return JSON.parse(decoder.decode(box.plaintext));
    }
    async function openPapers(key) {
      const secret = lib.base64url.decode(key);
      if (secret.byteLength !== 32 || !Object.keys(vault.parts).length) throw Error('Thiếu dữ liệu đề.');
      const files = await Promise.all(
        Object.entries(vault.parts).map(async ([name, content]) => [
          name,
          await openBox(content, secret, name),
        ]),
      );
      return Object.fromEntries(files);
    }
    async function student(enteredName, ticket) {
      const name = nameOf(enteredName);
      if (!validName(name)) throw Error('Nhập tên được ghi trên mã của bạn.');
      const code = String(ticket || '').replace(/\s+/g, '');
      if (!code || code.length > 2400) throw Error('Hãy nhập mã học sinh do quản trị viên cấp.');
      let payload;
      try {
        ({ payload } = await lib.jwtVerify(code, await publicKey, {
          issuer,
          audience,
          algorithms: ['ES256'],
          typ: 'thithu-student+jwt',
          requiredClaims: ['sub', 'jti', 'iat', 'exp', 'name', 'bank'],
        }));
        if (
          typeof payload.name !== 'string' ||
          !validName(payload.name) ||
          payload.name.toLowerCase() !== name.toLowerCase() ||
          !/^[a-f0-9-]{36}$/.test(payload.sub) ||
          !Number.isSafeInteger(payload.exp) ||
          payload.exp <= payload.iat ||
          payload.iat > seconds() + 120
        )
          throw Error('Invalid ticket.');
      } catch (e) {
        if (e.code === 'ERR_JWT_EXPIRED') throw Error('Mã đã hết hạn. Hãy nhờ quản trị viên cấp lại mã.');
        throw Error('Tên hoặc mã chưa đúng. Hãy kiểm tra tên và dán đầy đủ mã được cấp.');
      }
      let papers;
      try {
        papers = await openPapers(payload.bank);
      } catch {
        throw Error('Chưa mở được bộ đề. Hãy tải lại trang và thử lại.');
      }
      if (payload.exp <= seconds()) throw Error('Mã đã hết hạn. Hãy nhờ quản trị viên cấp lại mã.');
      return {
        account: Object.freeze({
          admin: false,
          name: payload.name,
          id: payload.sub,
          expires: payload.exp * 1000,
        }),
        papers,
      };
    }
    async function owner(text) {
      try {
        if (typeof text !== 'string' || text.length > 4096) throw Error();
        const key = JSON.parse(text);
        if (
          key.format !== 'thithu-owner-v1' ||
          key.site !== vault.site ||
          key.signing?.kty !== 'EC' ||
          !key.signing.d
        )
          throw Error();
        const signer = await lib.importJWK(key.signing, 'ES256', { extractable: false });
        // A file claiming the owner's name is insufficient. Prove possession of the matching signing key.
        const proof = await new lib.SignJWT({})
          .setProtectedHeader({ alg: 'ES256', typ: 'thithu-proof+jwt' })
          .setIssuer(issuer)
          .setAudience(audience)
          .setJti(crypto.randomUUID())
          .setIssuedAt()
          .setExpirationTime('60s')
          .sign(signer);
        await lib.jwtVerify(proof, await publicKey, {
          issuer,
          audience,
          algorithms: ['ES256'],
          typ: 'thithu-proof+jwt',
        });
        const papers = await openPapers(key.bankKey);
        const rosterSecret = lib.base64url.decode(key.rosterKey);
        if (rosterSecret.length !== 32) throw Error();
        const bank = key.bankKey;
        async function issue(value, days, previousId) {
          const name = nameOf(value);
          if (!validName(name)) throw Error('Tên học sinh cần từ 1 đến 60 ký tự, không dùng dấu < hoặc >.');
          if (![1, 7, 30, 90, 180, 365].includes(days)) throw Error('Hãy chọn thời hạn của mã.');
          const id = /^[a-f0-9-]{36}$/.test(previousId) ? previousId : crypto.randomUUID();
          const issued = seconds(),
            expires = issued + days * 86400;
          const code = await new lib.SignJWT({ name, bank })
            .setProtectedHeader({ alg: 'ES256', typ: 'thithu-student+jwt' })
            .setIssuer(issuer)
            .setAudience(audience)
            .setSubject(id)
            .setJti(crypto.randomUUID())
            .setIssuedAt(issued)
            .setExpirationTime(expires)
            .sign(signer);
          return { id, name, code, issued: issued * 1000, expires: expires * 1000 };
        }
        async function sealRoster(entries) {
          return new lib.CompactEncrypt(encoder.encode(JSON.stringify(entries)))
            .setProtectedHeader({ alg: 'dir', enc: 'A256GCM', typ: 'thithu-roster', kid: vault.site })
            .encrypt(rosterSecret);
        }
        const openRoster = (value) => openBox(value, rosterSecret, 'roster');
        return {
          account: Object.freeze({
            admin: true,
            name: 'Quản trị viên',
            id: 'owner',
            issue,
            sealRoster,
            openRoster,
          }),
          papers,
        };
      } catch {
        throw Error('Tệp khóa quản trị không hợp lệ hoặc không thuộc kho đề này.');
      }
    }
    return Object.freeze({ student, owner });
  }
  if (typeof window !== 'undefined') window.createExamAccess = createAccess;
  if (typeof module === 'object' && module.exports) module.exports = createAccess;
})();
