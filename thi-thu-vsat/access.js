// Only the owner can sign a new directory. Student credentials and the admin roster
// use different encryption keys. All short-code lookups happen on the student's device.
(function () {
  'use strict';
  const encoder = new TextEncoder(),
    decoder = new TextDecoder();
  const nameOf = (s) => (typeof s === 'string' ? s.normalize('NFC').trim().replace(/\s+/gu, ' ') : '');
  const validName = (name) => name.length > 0 && name.length <= 60 && !/[\u0000-\u001f\u007f<>]/u.test(name);
  const validId = (s) => typeof s === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
  const audience = 'thithu-vsat',
    alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seconds = () => Math.floor(Date.now() / 1000);
  const validTime = (r) =>
    Number.isSafeInteger(r.issued) && Number.isSafeInteger(r.expires) && r.issued > 0 && r.expires > r.issued;
  const isLong = (s) => typeof s === 'string' && s.length <= 2400 && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(s);
  const isIndex = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{22}$/.test(s);
  const expired = () => Error('Mã đã hết hạn. Hãy nhờ quản trị viên cấp lại mã.');
  const invalid = () => Error('Tên hoặc mã chưa đúng. Hãy kiểm tra dấu tiếng Việt và mã được cấp.');
  const cancelled = () =>
    Object.assign(Error('Mã đã bị hủy hoặc được cấp lại. Hãy liên hệ quản trị viên để lấy mã mới.'), {
      code: 'REVOKED',
    });
  const unavailable = () =>
    Object.assign(Error('Chưa kiểm tra được mã. Hãy kiểm tra kết nối mạng rồi thử lại.'), {
      code: 'UNAVAILABLE',
    });
  const conflict = () => Error('Danh sách đã thay đổi. Hãy bấm Làm mới rồi thử lại.');
  function clean(code) {
    if (typeof code !== 'string' || code.length > 2500) return '';
    const raw = code.replace(/\s+/gu, '');
    if (isLong(raw)) return raw;
    const plain = raw.replace(/[-‐‑–—]/gu, '').toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{12}$/.test(plain)) return '';
    return plain.match(/.{4}/g).join('-');
  }
  function randomCode() {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    return clean(Array.from(bytes, (b) => alphabet[b & 31]).join(''));
  }
  function createAccess(lib, vault, sync) {
    const publicKey = lib.importJWK(vault.publicKey, 'ES256');
    const issuer = 'urn:thithu:' + vault.site;
    const algorithms = { keyManagementAlgorithms: ['dir'], contentEncryptionAlgorithms: ['A256GCM'] };
    const digest = async (data) =>
      lib.base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(data))));
    const legacyKey = async (id) => (await digest(issuer + ':legacy:' + id)).slice(0, 22);
    const metadata = (kind) => ({ alg: 'dir', enc: 'A256GCM', kid: vault.site, typ: 'thithu-' + kind });
    async function sealBox(data, secret, kind) {
      return new lib.CompactEncrypt(encoder.encode(JSON.stringify(data)))
        .setProtectedHeader(metadata(kind))
        .encrypt(secret);
    }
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
    // Generate an opaque record locator and a separate secret. A public directory contains
    // neither a fast hash of the code nor a plaintext name, code, bank key or account ID.
    async function derive(name, code) {
      const password = await crypto.subtle.importKey(
        'raw',
        encoder.encode(code.replaceAll('-', '')),
        'PBKDF2',
        false,
        ['deriveBits'],
      );
      const bits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          hash: 'SHA-256',
          iterations: 600000,
          salt: encoder.encode(issuer + ':pass-v2:' + name.toLowerCase()),
        },
        password,
        256,
      );
      const seed = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveBits']);
      const expanded = new Uint8Array(
        await crypto.subtle.deriveBits(
          {
            name: 'HKDF',
            hash: 'SHA-256',
            salt: encoder.encode(issuer),
            info: encoder.encode('thithu-pass-v2'),
          },
          seed,
          384,
        ),
      );
      return { index: lib.base64url.encode(expanded.slice(0, 16)), secret: expanded.slice(16) };
    }
    // Separate the upload credential, the submission key and local history from the login key.
    async function scoreKeys(secret) {
      const seed = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
      const bytes = new Uint8Array(await crypto.subtle.deriveBits({
        name: 'HKDF', hash: 'SHA-256', salt: encoder.encode(issuer), info: encoder.encode('vsat-results-v1'),
      }, seed, 768));
      return { token: lib.base64url.encode(bytes.slice(0, 32)), encryption: bytes.slice(32, 64), local: bytes.slice(64) };
    }
    const attemptId = (id, idx) => digest(issuer + ':attempt:' + id + ':' + idx);
    async function studentResults(pass, secret, tag) {
      const keys = await scoreKeys(secret);
      const local = pass.historyKey ? lib.base64url.decode(pass.historyKey) : keys.local;
      return Object.freeze({
        tag,
        localId: (await digest(issuer + ':history:' + lib.base64url.encode(local))).slice(0, 16),
        lock: (value) => sealBox(value, local, 'history'),
        unlock: (value) => openBox(value, local, 'history'),
        prepare: async ({ idx, examId, started, finished, auto, answers }) => {
          const attempt = await attemptId(pass.id, idx);
          const sealed = await sealBox({ tag, idx, examId, started, finished, auto: !!auto, answers }, keys.encryption, 'submission-v1');
          return { attempt, sealed };
        },
        postToken: () => keys.token,
      });
    }
    const revisionKey = 'thithu.directory.' + vault.site;
    let last = null;
    function newest() {
      try {
        const saved = JSON.parse(localStorage.getItem(revisionKey));
        if (
          Number.isSafeInteger(saved?.revision) &&
          validId(saved.id) &&
          (!last || saved.revision > last.revision)
        )
          last = saved;
      } catch {
        /* Keep the in-memory version when storage is disabled. */
      }
      return last;
    }
    async function parseDirectory(text) {
      if (typeof text !== 'string' || text.length > 8 * 1024 * 1024) throw Error();
      const [header, body, ...extra] = text.trim().split(/\r?\n/);
      if (!header || header.length > 1600 || !body || extra.length) throw Error();
      const { payload: p } = await lib.jwtVerify(header, await publicKey, {
        issuer,
        audience,
        algorithms: ['ES256'],
        typ: 'thithu-directory+jwt',
        requiredClaims: ['jti', 'iat', 'revision', 'previous', 'hash'],
      });
      if (
        !validId(p.jti) ||
        !Number.isSafeInteger(p.revision) ||
        p.revision < 1 ||
        (p.revision === 1 ? p.previous !== 'root' : !validId(p.previous)) ||
        p.hash !== (await digest(body))
      )
        throw Error();
      const { active, retired, roster } = JSON.parse(body);
      if (
        !active ||
        typeof active !== 'object' ||
        Array.isArray(active) ||
        !Array.isArray(retired) ||
        !retired.every(isIndex) ||
        typeof roster !== 'string' ||
        !roster ||
        Object.entries(active).some(
          ([id, box]) => !isIndex(id) || typeof box !== 'string' || !box || box.length > 2800,
        )
      )
        throw Error();
      const blocked = new Set(retired);
      if (Object.keys(active).some((id) => blocked.has(id))) throw Error();
      return { header, id: p.jti, revision: p.revision, previous: p.previous, active, blocked, roster };
    }
    async function readDirectory(previous, { minimum = 0, fresh = false } = {}) {
      try {
        const decode = (raw, cached) =>
          cached && raw === cached.header ? cached : parseDirectory(raw);
        let raw;
        try {
          raw = await sync.read(previous?.header);
        } catch (err) {
          if (!sync.readHead) throw err;
        }
        let page = raw === undefined ? null : await decode(raw, previous);
        const floor = Math.max(minimum, newest()?.revision || 0);
        if (sync.readHead && (fresh || !page || page.revision < floor)) {
          const cache = page || previous;
          let independent;
          try {
            independent = await sync.readHead(cache?.header);
          } catch (err) {
            // The primary is still usable during an API outage, subject to the same checks below.
            if (!page) throw err;
          }
          if (independent !== undefined) {
            const head = await decode(independent, cache);
            if (page && head.revision === page.revision && head.id !== page.id) throw Error();
            if (!page || head.revision > page.revision) page = head;
          }
        }
        if (!page) throw Error();
        // Another tab can advance the local revision while either network read is in flight.
        const seen = newest();
        if (
          seen &&
          (page.revision < seen.revision || (page.revision === seen.revision && seen.id !== page.id))
        )
          throw Error();
        if (!seen || page.revision > seen.revision) {
          last = { revision: page.revision, id: page.id };
          try {
            localStorage.setItem(revisionKey, JSON.stringify(last));
          } catch {
            /* private mode */
          }
        }
        return page;
      } catch {
        throw unavailable();
      }
    }
    async function legacy(name, code) {
      try {
        const { payload: p } = await lib.jwtVerify(code, await publicKey, {
          issuer,
          audience,
          algorithms: ['ES256'],
          typ: 'thithu-student+jwt',
          requiredClaims: ['sub', 'jti', 'iat', 'exp', 'name', 'bank'],
        });
        if (
          !validId(p.sub) ||
          !validId(p.jti) ||
          !Number.isSafeInteger(p.exp) ||
          !Number.isSafeInteger(p.iat) ||
          p.exp <= p.iat ||
          p.iat > seconds() + 120 ||
          typeof p.name !== 'string' ||
          p.name.toLowerCase() !== name.toLowerCase()
        )
          throw Error();
        return { id: p.sub, name: p.name, issued: p.iat * 1000, expires: p.exp * 1000, bank: p.bank };
      } catch (e) {
        if (e.code === 'ERR_JWT_EXPIRED') throw expired();
        throw invalid();
      }
    }
    async function student(enteredName, ticket) {
      const name = nameOf(enteredName);
      if (!validName(name)) throw Error('Nhập tên được ghi trên mã của bạn.');
      if (!ticket) throw Error('Hãy nhập mã học sinh do quản trị viên cấp.');
      const code = clean(ticket);
      if (!code) throw invalid();
      const old = isLong(code);
      let pass = old ? await legacy(name, code) : null;
      const [{ index, secret }, page] = await Promise.all([
        old ? legacyKey(pass.id).then((index) => ({ index })) : derive(name, code),
        // A first-time login has no local revision floor. Check for both new and revoked codes.
        readDirectory(null, { fresh: true }),
      ]);
      if (page.blocked.has(index)) throw cancelled();
      if (!old) {
        if (!Object.hasOwn(page.active, index)) throw invalid();
        try {
          pass = await openBox(page.active[index], secret, 'pass-v2');
        } catch {
          throw invalid();
        }
      }
      if (
        !validId(pass.id) ||
        !validTime(pass) ||
        pass.issued > Date.now() + 120000 ||
        typeof pass.name !== 'string' ||
        !validName(pass.name) ||
        pass.name.toLowerCase() !== name.toLowerCase()
      )
        throw invalid();
      if (pass.expires <= Date.now()) throw expired();
      let papers;
      try {
        papers = await openPapers(pass.bank);
      } catch {
        throw Error('Chưa mở được bộ đề. Hãy tải lại trang và thử lại.');
      }
      if (pass.expires <= Date.now()) throw expired();
      let current = page;
      const original = old ? null : page.active[index];
      async function recheck() {
        const updated = await readDirectory(current);
        if (updated.blocked.has(index) || (!old && updated.active[index] !== original)) throw cancelled();
        current = updated;
      }
      return {
        account: Object.freeze({
          admin: false,
          name: pass.name,
          id: pass.id,
          expires: pass.expires,
          results: old ? null : await studentResults(pass, secret, index),
          recheck,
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
        const signed = (typ, payload) =>
          new lib.SignJWT(payload)
            .setProtectedHeader({ alg: 'ES256', typ })
            .setIssuer(issuer)
            .setAudience(audience)
            .setJti(crypto.randomUUID())
            .setIssuedAt();
        const proof = await signed('thithu-proof+jwt', {}).setExpirationTime('60s').sign(signer);
        await lib.jwtVerify(proof, await publicKey, {
          issuer,
          audience,
          algorithms: ['ES256'],
          typ: 'thithu-proof+jwt',
        });
        const bank = key.bankKey,
          papers = await openPapers(bank);
        const rosterSecret = lib.base64url.decode(key.rosterKey);
        if (rosterSecret.length !== 32) throw Error();
        const sealRoster = (entries) => sealBox(entries, rosterSecret, 'roster');
        const openRoster = (value) => openBox(value, rosterSecret, 'roster');
        function validRow(r) {
          if (
            !r ||
            !validId(r.id) ||
            !validName(nameOf(r.name)) ||
            nameOf(r.name) !== r.name ||
            (r.group !== undefined &&
              (typeof r.group !== 'string' ||
                nameOf(r.group) !== r.group ||
                r.group.length > 40 ||
                /[\u0000-\u001f\u007f<>]/u.test(r.group))) ||
            !validTime(r)
          )
            return false;
          if (r.revoked) return Number.isSafeInteger(r.revoked) && r.revoked > 0 && r.code === '';
          return !!r.code && r.code === clean(r.code) && (isLong(r.code) || isIndex(r.index));
        }
        async function readRoster(text) {
          const rows = await openRoster(text);
          if (
            !Array.isArray(rows) ||
            !rows.every(validRow) ||
            new Set(rows.map((r) => r.id)).size !== rows.length
          )
            throw Error();
          return rows;
        }
        const cachedKeys = new Map();
        async function keysFor(entry) {
          if (!entry?.index || entry.revoked || !entry.code) throw conflict();
          if (!cachedKeys.has(entry.index)) {
            const { index, secret } = await derive(entry.name, entry.code);
            if (index !== entry.index) throw conflict();
            cachedKeys.set(index, await scoreKeys(secret));
          }
          return cachedKeys.get(entry.index);
        }
        async function historyKeyOf(entry) {
          if (entry?.historyKey) return entry.historyKey;
          if (!entry?.index || !entry.code || entry.revoked) return undefined;
          return lib.base64url.encode((await keysFor(entry)).local);
        }
        async function grantList(page) {
          const rows = page.entries.filter((r) => !r.revoked && r.index && r.expires > Date.now());
          const grants = [];
          for (let i = 0; i < rows.length; i += 3) {
            grants.push(...await Promise.all(rows.slice(i, i+3).map(async (r) => {
              const { token, encryption } = await keysFor(r);
              const capsule = await sealBox({ id:r.id, tag:r.index, issued:r.issued, expires:r.expires,
                key:lib.base64url.encode(encryption) }, rosterSecret, 'score-capsule');
              return { tag:r.index, expires:r.expires, proof:await digest(token), capsule };
            })));
          }
          return { revision:page.revision, snapshot:page.id, grants };
        }
        async function openScore(row) {
          const capsule = await openBox(row.capsule, rosterSecret, 'score-capsule');
          if (capsule.tag !== row.tag || !validId(capsule.id) || !validTime(capsule)) throw Error();
          const data = await openBox(row.sealed, lib.base64url.decode(capsule.key), 'submission-v1');
          if (data.tag !== row.tag || typeof data.idx !== 'string' || data.idx.length > 100 ||
            await attemptId(capsule.id, data.idx) !== row.attempt || row.received > capsule.expires) throw Error();
          return { ...data, studentId: capsule.id, received: row.received };
        }
        async function signScoreRequest(path, text) {
          if (!['/v1/state', '/v1/roster', '/v1/list'].includes(path)) throw Error();
          return signed('thithu-score-owner+jwt', { path, hash: await digest(text) })
            .setAudience(issuer + ':scores').setExpirationTime('75s').sign(signer);
        }
        async function issue(value, days, previousId, group = '', prior) {
          const name = nameOf(value);
          if (!validName(name)) throw Error('Tên học sinh cần từ 1 đến 60 ký tự, không dùng dấu < hoặc >.');
          if (![1, 7, 30, 90, 180, 365].includes(days)) throw Error('Hãy chọn thời hạn của mã.');
          const id = validId(previousId) ? previousId : crypto.randomUUID();
          const issued = Date.now(),
            expires = issued + days * 86400000;
          const code = randomCode();
          const { index, secret } = await derive(name, code);
          if (prior && prior.id !== id) throw conflict();
          const historyKey = await historyKeyOf(prior);
          const box = await sealBox({ id, name, issued, expires, bank, historyKey }, secret, 'pass-v2');
          const entry = { id, name, code, issued, expires, index, group: nameOf(group), ...(historyKey ? {historyKey} : {}) };
          cachedKeys.set(index, await scoreKeys(secret));
          if (!validRow(entry)) throw Error('Tên lớp không hợp lệ.');
          // Keep the public envelope out of backups and the local roster.
          Object.defineProperty(entry, 'box', { value: box });
          return Object.freeze(entry);
        }
        async function pack(base, active, retired, entries) {
          const body = JSON.stringify({
            active,
            retired: Array.from(retired),
            roster: await sealRoster(entries),
          });
          const header = await signed('thithu-directory+jwt', {
            revision: base ? base.revision + 1 : 1,
            previous: base ? base.id : 'root',
            hash: await digest(body),
          }).sign(signer);
          const content = header + '\n' + body + '\n';
          if (content.length > 8 * 1024 * 1024) throw Error('Danh sách đã quá lớn để đồng bộ.');
          const directory = await parseDirectory(content);
          return { content, id: directory.id, revision: directory.revision };
        }
        async function withEntries(snapshot) {
          const entries = await readRoster(snapshot.roster);
          const activeRows = entries.filter((r) => !r.revoked);
          if (
            activeRows.length !== Object.keys(snapshot.active).length ||
            activeRows.some((r) => !Object.hasOwn(snapshot.active, r.index))
          )
            throw unavailable();
          return { ...snapshot, entries };
        }
        async function directory(options) {
          return withEntries(await readDirectory(null, options));
        }
        // A pasted update is untrusted and not yet public. Verify it locally and never
        // advance the last-seen revision until GitHub returns that signed directory.
        async function previewUpdate(text) {
          return withEntries(await parseDirectory(text));
        }
        // A whole class is written in a single signed snapshot. The caller only receives
        // a publishable result after every student's envelope has been prepared.
        async function planBatch(base, rows) {
          if (!base || !Array.isArray(rows) || !rows.length || rows.length > 60) throw conflict();
          const active = { ...base.active };
          const names = new Set(base.entries.map((r) => r.name.toLowerCase()));
          const ids = new Set(base.entries.map((r) => r.id));
          const codes = new Set(base.entries.filter((r) => r.code).map((r) => r.code));
          for (const row of rows) {
            if (
              !validRow(row) ||
              !row.box ||
              !isIndex(row.index) ||
              row.revoked ||
              row.expires <= Date.now() ||
              names.has(row.name.toLowerCase()) ||
              ids.has(row.id) ||
              codes.has(row.code) ||
              Object.hasOwn(active, row.index) ||
              base.blocked.has(row.index)
            )
              throw conflict();
            names.add(row.name.toLowerCase());
            ids.add(row.id);
            codes.add(row.code);
            active[row.index] = row.box;
          }
          return pack(base, active, new Set(base.blocked), [...rows, ...base.entries]);
        }
        // Class changes only touch the owner's encrypted roster. Student sessions keep
        // their original envelope, ID and expiry, including sessions currently in progress.
        async function changeGroup(base, prior, group) {
          const old = base?.entries.find((row) => row.id === prior?.id);
          if (
            !old ||
            old.revoked ||
            !old.index ||
            old.expires <= Date.now() ||
            old.code !== prior.code ||
            (old.group || '') !== (prior.group || '')
          )
            throw conflict();
          const updated = { ...old, group: nameOf(group) };
          if (!validRow(updated)) throw Error('Tên lớp không hợp lệ.');
          return pack(
            base,
            base.active,
            base.blocked,
            base.entries.map((row) => (row.id === old.id ? updated : row)),
          );
        }
        async function plan(base, prior, next) {
          if (
            !base ||
            (!prior && !next) ||
            (next && (!next.box || !validRow(next))) ||
            (prior && !validRow(prior))
          )
            throw conflict();
          const id = prior?.id || next.id;
          const remote = base.entries.find((r) => r.id === id);
          if (
            remote
              ? !prior ||
                remote.code !== prior.code ||
                remote.revoked !== prior.revoked ||
                (remote.group || '') !== (prior.group || '')
              : prior && !isLong(prior.code)
          )
            throw conflict();
          if (next && (next.id !== id || (prior && next.name !== prior.name))) throw conflict();
          if (!next && prior.revoked) throw conflict();
          const active = { ...base.active },
            retired = new Set(base.blocked);
          if (prior) {
            retired.add(await legacyKey(id));
            if (prior.index) {
              delete active[prior.index];
              retired.add(prior.index);
            }
          }
          if (next) {
            if (Object.hasOwn(active, next.index) || retired.has(next.index)) throw conflict();
            active[next.index] = next.box;
          }
          const changed = next || {
            id,
            name: prior.name,
            group: prior.group || '',
            issued: prior.issued,
            expires: prior.expires,
            code: '',
            historyKey: await historyKeyOf(prior),
            revoked: Date.now(),
          };
          return pack(base, active, retired, [changed, ...base.entries.filter((r) => r.id !== id)]);
        }
        return {
          account: Object.freeze({
            admin: true,
            signVideo: payload => signed('thithu-video+jwt', payload).setExpirationTime('20m').sign(signer),
            name: 'Quản trị viên',
            id: 'owner',
            results: Object.freeze({ grantList, openScore, signScoreRequest }),
            issue,
            sealRoster,
            openRoster,
            readRoster,
            sealPending: (change) => sealBox(change, rosterSecret, 'pending'),
            openPending: (value) => openBox(value, rosterSecret, 'pending'),
            directory,
            previewUpdate,
            plan,
            planBatch,
            changeGroup,
            initialize: () => pack(null, {}, [], []),
            sync,
          }),
          papers,
        };
      } catch {
        throw Error('Tệp khóa quản trị không hợp lệ hoặc không thuộc kho đề này.');
      }
    }
    return Object.freeze({ student, owner, clean });
  }
  if (typeof window !== 'undefined') window.createExamAccess = createAccess;
  if (typeof module === 'object' && module.exports) module.exports = createAccess;
})();
