// Local-only GitHub publisher for ThiThử. Node.js 20+ and Git. No private key or GitHub token here.
// The browser signs each change. Only one verified, encrypted file is accepted, on a fixed branch.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { createPublicKey, createHash, verify } = require('node:crypto');
const config = {
  site: '0c1fefff-a09b-4d26-afee-784a3ef4b372',
  publicKey: {
    kty: 'EC',
    x: 'vaa_UKZGt-50bRYxjdRib9jme8ffRtdxUx82DSXZWYQ',
    y: 'F2cz2Wyvddy4kBVd1rX7dgV7YRnuyY2AIv_TRtrlOa8',
    crv: 'P-256',
  },
  origin: 'https://nguyenhuunhan2009.github.io',
  remote: 'https://github.com/NguyenHuuNhan2009/Toanhoc.git',
  port: 49841,
  desktopPort: 49842,
};
const branch = 'refs/heads/vsat-codes';
const limit = 8 * 1024 * 1024;
const abort = () => {
  throw Object.assign(Error('Invalid encrypted directory'), { syncCode: 'invalid' });
};
const decode = (raw) => JSON.parse(Buffer.from(raw, 'base64url').toString());
const uuid = (s) => typeof s === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
const locator = (s) => typeof s === 'string' && /^[\w-]{22}$/.test(s);
function inspect(value, installation = config) {
  if (typeof value !== 'string' || !value || value.length > limit) abort();
  const [header, body, ...more] = value.trim().split(/\r?\n/);
  if (!header || !body || more.length || header.length > 1600 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(header))
    abort();
  const [h, p, sig] = header.split('.');
  const k = createPublicKey({ key: installation.publicKey, format: 'jwk' });
  if (
    !verify(
      'sha256',
      Buffer.from(h + '.' + p),
      { key: k, dsaEncoding: 'ieee-p1363' },
      Buffer.from(sig, 'base64url'),
    )
  )
    abort();
  const alg = decode(h),
    meta = decode(p);
  if (
    alg.alg !== 'ES256' ||
    alg.typ !== 'thithu-directory+jwt' ||
    meta.iss !== 'urn:thithu:' + installation.site ||
    meta.aud !== 'thithu-vsat' ||
    !uuid(meta.jti) ||
    !Number.isSafeInteger(meta.revision) ||
    meta.revision < 1 ||
    (meta.revision === 1 ? meta.previous !== 'root' : !uuid(meta.previous)) ||
    createHash('sha256').update(body).digest('base64url') !== meta.hash
  )
    abort();
  const doc = JSON.parse(body);
  const envelope = (box, kind) => {
    if (typeof box !== 'string' || !/^[\w-]+\.\.[\w-]{16}\.[\w-]+\.[\w-]{22}$/.test(box)) abort();
    const opt = decode(box.split('.', 1)[0]);
    if (
      opt.alg !== 'dir' ||
      opt.enc !== 'A256GCM' ||
      opt.kid !== installation.site ||
      opt.typ !== 'thithu-' + kind
    )
      abort();
  };
  if (
    Object.keys(doc).sort().join() !== 'active,retired,roster' ||
    !doc.active ||
    typeof doc.active !== 'object' ||
    Array.isArray(doc.active) ||
    !Array.isArray(doc.retired) ||
    !doc.retired.every(locator)
  )
    abort();
  const retired = new Set(doc.retired);
  for (const [id, box] of Object.entries(doc.active)) {
    if (!locator(id) || retired.has(id)) abort();
    envelope(box, 'pass-v2');
  }
  envelope(doc.roster, 'roster');
  return {
    id: meta.jti,
    previous: meta.previous,
    revision: meta.revision,
    retired,
    active: doc.active,
    content: header + '\n' + body + '\n',
  };
}
// Only report a fixed error category. Raw Git output may contain account details.
function failureCode(error, stderr, op) {
  if (error.killed || error.code === 'ETIMEDOUT') return op === 'push' ? 'uncertain' : 'timeout';
  if (/non-fast-forward|fetch first|cannot lock ref|stale info/i.test(stderr)) return 'conflict';
  if (/permission .* denied|access denied|not allowed to push|403|protected branch/i.test(stderr)) return 'denied';
  if (/authentication failed|could not read username|credential|terminal prompts disabled|401/i.test(stderr)) return 'auth';
  if (/unable to access|could not resolve|timed out|connect|network|TLS|SSL|RPC failed|hung up/i.test(stderr))
    return op === 'push' ? 'uncertain' : 'network';
  return op === 'push' ? 'uncertain' : op === 'fetch' || op === 'ls-remote' ? 'read-failed' : 'local-error';
}
function runner(binary, dir) {
  return (args, input = '') =>
    new Promise((resolve, reject) => {
      const child = execFile(
        binary,
        [
          '-c',
          'user.name=ThiThu',
          '-c',
          'user.email=363506847+NguyenHuuNhan2009@users.noreply.github.com',
          '-c',
          'commit.gpgsign=false',
          ...args,
        ],
        { cwd: dir, windowsHide: true, timeout: args[0] === 'push' ? 90000 : 35000, maxBuffer: limit + 4096, encoding: 'utf8' },
        (err, stdout, stderr) => err
          ? reject(Object.assign(Error('Git operation failed'), { syncCode: failureCode(err, stderr, args[0]) }))
          : resolve(stdout.trim()),
      );
      child.stdin.on('error', () => {});
      child.stdin.end(input);
    });
}
function releaseTemporaryRepo(dir) {
  if (!dir || path.dirname(dir) !== path.resolve(os.tmpdir()) || !path.basename(dir).startsWith('thithu-vsat-')) return;
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  } catch {
    // A temporary file lock after a successful push must not cause a false failure.
    console.log('Windows dang giu thu muc tam. Ket qua dong bo khong thay doi.');
  }
}
async function fetchDirectory(git, installation) {
  await git(['fetch', '--no-tags', '--depth=1', installation.remote, branch]);
  const parent = await git(['rev-parse', 'FETCH_HEAD']);
  if (!/^[a-f0-9]{40,64}$/.test(parent)) abort();
  if ((await git(['ls-tree', '-r', '--name-only', parent])) !== 'registry.txt') abort();
  const prior = inspect(await git(['show', parent + ':registry.txt']), installation);
  return { parent, prior };
}
async function readDirect(installation = config, gitPath = 'git') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'thithu-vsat-'));
  try {
    const git = runner(gitPath, dir);
    await git(['init', '--bare', '--quiet']);
    return (await fetchDirectory(git, installation)).prior.content;
  } finally {
    releaseTemporaryRepo(dir);
  }
}
function publisher(installation = config, gitPath = 'git') {
  let busy = false;
  return async (content, initialize = false) => {
    const next = inspect(content, installation);
    if (busy) return 'busy';
    busy = true;
    let dir;
    try {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'thithu-vsat-'));
      const git = runner(gitPath, dir);
      await git(['init', '--bare', '--quiet']);
      let parent;
      if (initialize) {
        if (
          next.revision !== 1 ||
          next.previous !== 'root' ||
          next.retired.size ||
          Object.keys(next.active).length
        )
          abort();
        if (await git(['ls-remote', '--heads', installation.remote, branch])) return 'conflict';
      } else {
        const fetched = await fetchDirectory(git, installation);
        parent = fetched.parent;
        const prior = fetched.prior;
        if (next.id === prior.id && next.content === prior.content) return 'published';
        if (next.previous !== prior.id || next.revision !== prior.revision + 1) return 'conflict';
        for (const old of prior.retired) if (!next.retired.has(old)) return 'conflict';
        for (const [id, box] of Object.entries(prior.active)) {
          if (next.active[id] !== box && !next.retired.has(id)) return 'conflict';
        }
      }
      const blob = await git(['hash-object', '-w', '--stdin'], next.content);
      const tree = await git(['mktree'], '100644 blob ' + blob + '\tregistry.txt\n');
      const commit = await git([
        'commit-tree',
        tree,
        ...(parent ? ['-p', parent] : []),
        '-m',
        parent ? 'Cập nhật quyền làm bài V-SAT' : 'Khởi tạo danh sách V-SAT đã mã hóa',
      ]);
      await git(['push', '--porcelain', installation.remote, commit + ':' + branch]);
      return 'published';
    } finally {
      busy = false;
      releaseTemporaryRepo(dir);
    }
  };
}
function createServer(installation = config, publish = publisher(installation), desktop = null) {
  let reading = null;
  const server = http.createServer(async (req, res) => {
    const reply = (status, msg = '', type = 'text/plain; charset=utf-8') => {
      res.writeHead(status, {
        'Content-Type': type,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'X-Frame-Options': 'DENY',
        'Content-Security-Policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
      });
      res.end(msg);
    };
    const expectedHost = '127.0.0.1:' + server.address().port;
    if (req.headers.host !== expectedHost) return reply(403);
    if (desktop) {
      // Exactly one packaged document. No file system paths are taken from a request.
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      if (req.method === 'GET' && /^\/(?:\?[^#]*)?$/.test(req.url)) return reply(200, desktop.html, 'text/html; charset=utf-8');
      if (req.method === 'GET' && req.url === '/favicon.ico') return reply(204);
      const sameOrigin = req.headers.origin === 'http://' + expectedHost;
      const samePage = !req.headers.origin && req.headers['sec-fetch-site'] === 'same-origin';
      if (!sameOrigin && !(req.method === 'GET' && samePage)) return reply(403);
      if (req.method === 'GET' && req.url === '/directory' && req.headers['x-thithu'] === 'registry-v1') {
        try {
          if (!reading) reading = Promise.resolve().then(desktop.read).finally(() => { reading = null; });
          return reply(200, await reading);
        } catch (e) {
          const code = e.syncCode || 'read-failed';
          console.log('Chua doc duoc danh sach (' + code + ').');
          return reply(503, code);
        }
      }
    } else {
      if (req.headers.origin !== installation.origin) return reply(403);
      res.setHeader('Access-Control-Allow-Origin', installation.origin);
      res.setHeader('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-ThiThu');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
      return reply(204);
    }
    if (req.method === 'GET' && req.url === '/health')
      return reply(200, 'thithu-sync-v1:' + installation.site);
    if (
      req.method !== 'POST' ||
      req.url !== '/publish' ||
      req.headers['x-thithu'] !== 'registry-v1' ||
      !/^text\/plain(?:;|$)/i.test(req.headers['content-type'] || '')
    )
      return reply(403);
    if (+req.headers['content-length'] > limit) return reply(413);
    try {
      let size = 0;
      const chunks = [];
      for await (const part of req) {
        size += part.length;
        if (size > limit) return reply(413);
        chunks.push(part);
      }
      const status = await publish(Buffer.concat(chunks).toString());
      if (status === 'published') console.log('Da dong bo ma hoc sinh.');
      reply(200, status);
    } catch (e) {
      const code = e.syncCode || 'failed';
      console.log('Chua xac nhan duoc ban cap nhat (' + code + ').');
      reply(200, desktop ? code : 'failed');
    }
  });
  server.requestTimeout = 20000;
  server.headersTimeout = 10000;
  return server;
}
if (require.main === module) {
  const checkOnly = process.argv.includes('--check');
  const gitPath = process.argv[2] || 'git';
  const publish = checkOnly ? async () => 'failed' : publisher(config, gitPath);
  const documentFile = path.join(__dirname, 'ThiThu-QuanTri.html');
  const desktopOrigin = 'http://127.0.0.1:' + config.desktopPort;
  const desktopUrl = desktopOrigin + '/?quantri=1&dongbo=1&v=225';
  // Diagnostics never own the live port and never accept a pending class update.
  const server = createServer(config, publish);
  const launch = (url = config.origin + '/Toanhoc/thi-thu-vsat/?quantri=1&dongbo=1&v=225') => {
    if (process.argv.includes('--no-browser') || process.argv.includes('--check')) return;
    console.log('Trang quan tri: ' + url);
    execFile(
      path.join(process.env.SystemRoot, 'System32', 'rundll32.exe'),
      ['url.dll,FileProtocolHandler', url],
      { windowsHide: true },
      (err) => {
        if (err) console.log(url);
      },
    );
  };
  async function checkHealth(port = config.port, origin = config.origin) {
    const response = await fetch('http://127.0.0.1:' + port + '/health', {
      headers: { Origin: origin }, redirect: 'error', signal: AbortSignal.timeout(3000),
    });
    if (!response.ok || (await response.text()) !== 'thithu-sync-v1:' + config.site) abort();
  }
  // Read-only check. This also checks GitHub if the helper was already open.
  async function checkRemote() {
    try {
      const directory = inspect(await readDirect(config, gitPath));
      console.log('Da kiem tra chu ky danh sach. Phien ban ' + directory.revision + '.');
      console.log('Ket noi may quan tri va nhanh vsat-codes thanh cong.');
    } catch (e) {
      process.exitCode = 1;
      console.log('Chua doc duoc danh sach tren GitHub (' + (e.syncCode || 'read-failed') + ').');
    }
  }
  // Keep the web bridge available to already opened GitHub Pages tabs. The CMD page
  // has its own stable origin, so its requests never depend on a cross-site permission.
  if (!checkOnly && fs.existsSync(documentFile)) {
    const html = fs.readFileSync(documentFile, 'utf8');
    if (!html.includes('<body data-admin="1">') || !html.includes('data-source="registry.js"') || !html.includes('data-cmd-version="225"')) {
      console.log('Ban quan tri khong cung phien ban. Giai nen lai ca bo ThiThu-QuanTri.zip.');
      process.exitCode = 1;
      return;
    }
    const local = createServer(config, publish, { html, read: () => readDirect(config, gitPath) });
    local.on('error', async (e) => {
      if (e.code === 'EADDRINUSE') {
        try {
          await checkHealth(config.desktopPort, desktopOrigin);
          const old = await fetch(desktopUrl, { redirect: 'error', signal: AbortSignal.timeout(4000) });
          if (!old.ok || (await old.text()) !== html) abort();
          console.log('Quan tri tren may dang mo.');
          launch(desktopUrl);
          return;
        } catch {}
      }
      console.log('Khong mo duoc trang quan tri tren may. Kiem tra cua so CMD quan tri cu.');
      process.exitCode = 1;
    });
    local.listen(config.desktopPort, '127.0.0.1', () => {
      server.on('error', e => {
        if (e.code !== 'EADDRINUSE') console.log('Trang tren may van hoat dong. The web cu khong ket noi duoc.');
      });
      server.listen(config.port, '127.0.0.1');
      console.log('ThiThu V-SAT | DONG BO TRUC TIEP QUA CMD\n' +
        '1. Giu cua so nay mo. Chon Khoa-admin-ThiThu.json tren trang Quan tri tren may.\n' +
        '2. Neu con ban cho o the cu, chon Nhan ban cho. Khong tao lai ma.\n' +
        '3. Khi xong, dang xuat va dong cua so nay.\n');
      launch(desktopUrl);
    });
    return;
  }
  server.on('error', async (err) => {
    if (!checkOnly && err.code === 'EADDRINUSE') {
      try {
        await checkHealth();
        launch();
        return;
      } catch {}
    }
    console.log('Khong the mo cua so dong bo. Hay dong cua so cu roi thu lai.');
    process.exitCode = 1;
  });
  server.listen(checkOnly ? 0 : config.port, '127.0.0.1', async () => {
    if (checkOnly) {
      try {
        await checkHealth(server.address().port);
        try {
          await checkHealth(config.desktopPort, desktopOrigin);
          console.log('Dong bo truc tiep qua CMD dang mo.');
        } catch { console.log('Mo Mo-Quan-Tri.cmd de dung trang quan tri tren may.'); }
        try {
          await checkHealth();
          console.log('Cua so dong bo dang mo.');
        } catch (err) {
          if (err.cause?.code !== 'ECONNREFUSED') throw err;
          console.log('Cua so dong bo chua mo. Mo Mo-Quan-Tri.cmd khi can quan ly ma.');
        }
        await checkRemote();
      } catch {
        process.exitCode = 1;
        console.log('Khong the kiem tra tien ich tren may nay.');
      } finally {
        server.close();
      }
      return;
    }
    console.log(
      'ThiThu V-SAT Toan | Dong bo da san sang.\n' +
      '1. Chon Khoa-admin-ThiThu.json trong thu muc ThiThu-QuanTri.\n' +
      '2. Dang nhap quan tri. Cho phep ket noi voi may nay neu trinh duyet hoi.\n' +
      '3. Giu cua so nay mo khi tao hoac huy ma. Dong cua so khi xong.\n',
    );
    launch();
  });
}
module.exports = { config, inspect, publisher, createServer, readDirect, failureCode };
