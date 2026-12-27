// Read one signed snapshot. No name, code, or identifier is ever part of a request.
(() => {
  'use strict';
  const project = 'NguyenHuuNhan2009/Toanhoc';
  const file = 'vsat-codes/registry.txt';
  const raw = 'https://raw.githubusercontent.com/' + project + '/' + file;
  const api = 'https://api.github.com/repos/' + project + '/contents/registry.txt?ref=vsat-codes';
  const bridge = 'http://127.0.0.1:49841';
  const limit = 8 * 1024 * 1024;
  const disconnected = () => Error('Chưa kiểm tra được mã. Hãy kiểm tra kết nối mạng rồi thử lại.');
  async function request(url, options, stopAt) {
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
      if (!response.ok || Number(response.headers.get('Content-Length')) > limit) throw Error();
      if (!response.body?.getReader) return await response.text();
      const reader = response.body.getReader(),
        decoder = new TextDecoder();
      let received = 0,
        data = '';
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) return data + decoder.decode();
          if ((received += value.length) > limit) throw Error();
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
      const nonce = Date.now() + '-' + crypto.randomUUID();
      try {
        return await request(raw + '?v=' + nonce, {}, previousHeader);
      } catch {
        try {
          return await request(
            api + '&v=' + nonce,
            { headers: { Accept: 'application/vnd.github.raw+json' } },
            previousHeader,
          );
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
        throw Error('Chưa xác nhận được thay đổi. Mở lại ứng dụng đồng bộ và bấm Làm mới danh sách.');
      }
      if (reply === 'conflict')
        throw Error('Danh sách đã thay đổi trên máy khác. Hãy bấm Làm mới rồi thử lại.');
      if (reply !== 'published')
        throw Error(
          'Chưa lưu được lên GitHub. Kiểm tra mạng và tài khoản GitHub trên máy bạn rồi bấm Làm mới.',
        );
    }
    return Object.freeze({
      read,
      connect,
      publish,
      get connected() {
        return connected;
      },
      editor: 'https://github.com/' + project + '/edit/' + file,
    });
  };
})();
