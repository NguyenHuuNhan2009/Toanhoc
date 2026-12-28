// Read one signed snapshot. No name, code, or identifier is ever part of a request.
(() => {
  'use strict';
  const project = 'NguyenHuuNhan2009/Toanhoc';
  const file = 'vsat-codes/registry.txt';
  const root = 'https://raw.githubusercontent.com/' + project + '/';
  const raw = root + file;
  const api = 'https://api.github.com/repos/' + project + '/';
  const contents = api + 'contents/registry.txt?ref=vsat-codes';
  const ref = 'refs/heads/vsat-codes';
  const nonce = () => Date.now() + '-' + crypto.randomUUID();
  let retryApiAt = 0;
  const bridge = 'http://127.0.0.1:49841';
  const limit = 8 * 1024 * 1024;
  const disconnected = () => Error('Chưa kiểm tra được mã. Hãy kiểm tra kết nối mạng rồi thử lại.');
  async function request(url, options, stopAt, maxBytes = limit) {
    const githubApi = url.startsWith(api);
    if (githubApi && Date.now() < retryApiAt) throw disconnected();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.method === 'POST' ? 90000 : 12000);
    try {
      const response = await fetch(url, {
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        ...options,
        signal: controller.signal,
      });
      if (githubApi && (response.status === 429 || response.status === 403 || response.headers.get('X-RateLimit-Remaining') === '0')) {
        const delay = Number(response.headers.get('Retry-After')) * 1000;
        const reset = Number(response.headers.get('X-RateLimit-Reset')) * 1000;
        retryApiAt = Math.max(Date.now() + (delay || 60000), reset || 0);
      }
      if (!response.ok || Number(response.headers.get('Content-Length')) > maxBytes) throw Error();
      if (!response.body?.getReader) {
        const data = await response.text();
        if (new TextEncoder().encode(data).length > maxBytes) throw Error();
        return data;
      }
      const reader = response.body.getReader(),
        decoder = new TextDecoder();
      let received = 0,
        data = '';
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) return data + decoder.decode();
          if ((received += value.length) > maxBytes) throw Error();
          data += decoder.decode(value, { stream: true });
          // Nothing has changed since login. Avoid downloading the whole class again.
          if (stopAt && data.startsWith(stopAt + '\n')) return stopAt;
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
    } finally {
      clearTimeout(timer);
    }
  }
  window.createExamSync = () => {
    let connected = false;
    async function read(previousHeader) {
      const version = nonce();
      try {
        return await request(raw + '?v=' + version, {}, previousHeader);
      } catch {
        try {
          return await request(
            contents + '&v=' + version,
            { headers: { Accept: 'application/vnd.github.raw+json' } },
            previousHeader,
          );
        } catch {
          throw disconnected();
        }
      }
    }
    // A successful branch read can still be cached. Resolve the Git ref independently
    // and pin the second read to a commit. access.js verifies the signed snapshot.
    async function readHead(previousHeader) {
      try {
        const value = await request(api + 'git/ref/heads/vsat-codes?v=' + nonce(), {}, null, 16384);
        const head = JSON.parse(value);
        const sha = head?.object?.sha;
        if (head?.ref !== ref || head.object?.type !== 'commit' || typeof sha !== 'string' || !/^[a-f0-9]{40}$/.test(sha))
          throw disconnected();
        return await request(root + sha + '/registry.txt', {}, previousHeader);
      } catch {
        // Keep using a separate public URL when the API quota is exhausted.
        try {
          return await request(root + ref + '/registry.txt?v=' + nonce(), {}, previousHeader);
        } catch {
          throw disconnected();
        }
      }
    }
    async function connect() {
      connected = false;
      try {
        const reply = await request(bridge + '/health', {});
        connected = reply === 'thithu-sync-v1:' + window.ExamVault.site;
      } catch {
        /* The optional desktop companion isn't running. */
      }
      return connected;
    }
    async function publish(signed) {
      if (!connected) throw Error('Chưa kết nối ứng dụng đồng bộ.');
      let reply;
      try {
        reply = await request(bridge + '/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8', 'X-ThiThu': 'registry-v1' },
          body: signed,
        });
      } catch {
        connected = false;
        throw Object.assign(Error('Mất kết nối khi gửi. Trang sẽ tự kiểm tra kết quả.'), { code: 'UNCERTAIN' });
      }
      if (reply === 'conflict')
        throw Object.assign(Error('Danh sách đã thay đổi trên máy khác.'), { code: 'CONFLICT' });
      if (reply !== 'published')
        throw Error(
          'Chưa lưu được lên GitHub. Kiểm tra mạng và tài khoản GitHub trên máy bạn rồi bấm Làm mới.',
        );
    }
    return Object.freeze({
      read,
      readHead,
      connect,
      publish,
      get connected() {
        return connected;
      },
      editor: 'https://github.com/' + project + '/edit/' + file,
    });
  };
})();
