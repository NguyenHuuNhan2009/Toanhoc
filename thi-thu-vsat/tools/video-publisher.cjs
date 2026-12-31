// Run on the owner's computer. Git handles GitHub sign-in; no credentials in the website.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { createPublicKey, verify, createHash } = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const { Transform } = require('node:stream');
const {prepareRuntime,makeVariants} = require('./video-runtime.cjs');
const config = {
  site: '0c1fefff-a09b-4d26-afee-784a3ef4b372',
  publicKey: { kty: 'EC', crv: 'P-256', x: 'vaa_UKZGt-50bRYxjdRib9jme8ffRtdxUx82DSXZWYQ', y: 'F2cz2Wyvddy4kBVd1rX7dgV7YRnuyY2AIv_TRtrlOa8' },
  remote: 'https://github.com/NguyenHuuNhan2009/Toanhoc.git', port: 49843,
};
const MAX_BYTES = 95 * 1024 * 1024;
const origins = new Set(['https://nguyenhuunhan2009.github.io', 'http://127.0.0.1:49842']);
function inspect(token, installation = config, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 5000) throw Error('invalid');
  const parts = token.split('.');
  if (parts.length !== 3 || !parts.every(p => /^[A-Za-z0-9_-]+$/.test(p))) throw Error('invalid');
  const [h, p, sig] = parts;
  const header = JSON.parse(Buffer.from(h, 'base64url'));
  if (header.alg !== 'ES256' || header.typ !== 'thithu-video+jwt') throw Error('invalid');
  const key = createPublicKey({ key: installation.publicKey, format: 'jwk' });
  if (!verify('sha256', Buffer.from(h + '.' + p), {key, dsaEncoding: 'ieee-p1363'}, Buffer.from(sig, 'base64url'))) throw Error('invalid');
  const item = JSON.parse(Buffer.from(p, 'base64url'));
  const seconds = Math.floor(now / 1000);
  if (item.iss !== 'urn:thithu:' + installation.site || item.aud !== 'thithu-vsat' ||
      !Number.isSafeInteger(item.iat) || !Number.isSafeInteger(item.exp) || item.iat > seconds + 30 || item.iat < seconds - 1200 || item.exp <= seconds || item.exp > item.iat + 1200 ||
      !/^[a-f0-9-]{36}$/.test(item.id) || !/^[a-f0-9]{64}$/.test(item.hash) ||
      !Number.isSafeInteger(item.size) || item.size < 1 || item.size > MAX_BYTES ||
      !['mp4', 'webm'].includes(item.ext) || typeof item.title !== 'string' || !item.title.trim() || item.title.length > 160 ||
      typeof item.description !== 'string' || item.description.length > 1200 ||
      !Number.isFinite(item.duration) || item.duration <= 0 || item.duration > 86400 ||
      !Number.isInteger(item.height) || item.height<1 || item.height>16384) throw Error('invalid');
  return item;
}
function runner(dir, binary = 'git') {
  return (args, input) => new Promise((resolve, reject) => {
    const child = execFile(binary, ['-c', 'user.name=ThiThu', '-c', 'user.email=363506847+NguyenHuuNhan2009@users.noreply.github.com', '-c', 'commit.gpgsign=false', ...args],
      {cwd:dir, windowsHide:true, timeout:180000, maxBuffer:2*1024*1024, encoding:'utf8'},
      (err, out) => err ? reject(Error(args[0] === 'push' ? 'push-failed' : 'git-failed')) : resolve(out.trim()));
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}
async function publish(dir, file, item, installation = config, gitPath = 'git') {
  const git = runner(dir, gitPath);
  await git(['init', '--bare', '--quiet']);
  await git(['remote', 'add', 'origin', installation.remote]);
  await git(['config', 'remote.origin.promisor', 'true']);
  await git(['config', 'remote.origin.partialclonefilter', 'blob:none']);
  await git(['fetch', '--no-tags', '--depth=1', '--filter=blob:none', 'origin', 'refs/heads/main']);
  const parent = await git(['rev-parse', 'FETCH_HEAD']);
  const catalogPath = 'thi-thu-vsat/videos/catalog.json';
  const present = await git(['ls-tree', parent, '--', catalogPath]);
  const catalog = present ? JSON.parse(await git(['show', parent + ':' + catalogPath])) : [];
  if (!Array.isArray(catalog) || catalog.length > 500) throw Error('catalog-invalid');
  const prior = catalog.find(row => row.id === item.id);
  if (prior) {
    if (prior.hash !== item.hash || prior.title !== item.title || prior.description !== item.description) throw Error('conflict');
    return {commit:parent, id:item.id};
  }
  const videoPath = 'thi-thu-vsat/videos/' + item.id + '.' + item.ext;
  const variants = installation.ffmpeg ? await makeVariants(file,item,installation.ffmpeg,dir,MAX_BYTES) : [];
  const blob = await git(['hash-object', '-w', '--', file]);
  catalog.unshift({id:item.id, title:item.title.trim(), description:item.description.trim(), duration:item.duration,
    src:item.id + '.' + item.ext, height:item.height, variants:variants.map(({file,...row})=>row), hash:item.hash, publishedAt:new Date().toISOString()});
  const manifest = await git(['hash-object', '-w', '--stdin'], JSON.stringify(catalog, null, 2) + String.fromCharCode(10));
  await git(['read-tree', parent]);
  await git(['update-index', '--add', '--cacheinfo', '100644,' + blob + ',' + videoPath]);
  await git(['update-index', '--add', '--cacheinfo', '100644,' + manifest + ',' + catalogPath]);
  for(const variant of variants) {
    const object=await git(['hash-object','-w','--',variant.file]);
    await git(['update-index','--add','--cacheinfo','100644,'+object+',thi-thu-vsat/videos/'+variant.src]);
  }
  const tree = await git(['write-tree']);
  const commit = await git(['commit-tree', tree, '-p', parent], 'Thêm video bài giảng: ' + item.title.trim() + String.fromCharCode(10));
  // Fast-forward only: concurrent website changes are never overwritten.
  await git(['push', 'origin', commit + ':refs/heads/main']);
  return {commit, id:item.id};
}
function createServer(installation = config, publishVideo = publish, gitPath = 'git') {
  let busy = false;
  const server = http.createServer(async (req, res) => {
    const reply = (status, body) => { if (!res.destroyed) {res.writeHead(status, {'Content-Type':'application/json', 'Cache-Control':'no-store'}); res.end(JSON.stringify(body));} };
    if (req.headers.host !== '127.0.0.1:' + server.address().port || !origins.has(req.headers.origin)) return reply(403, {error:'origin'});
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-ThiThu-Video');
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
      return reply(204, null);
    }
    if (req.method === 'GET' && req.url === '/health') return reply(200, {service:'thithu-video-v1', site:installation.site, maxBytes:MAX_BYTES});
    if (req.method !== 'POST' || req.url !== '/videos') return reply(404, {error:'not-found'});
    let item;
    try { item = inspect(req.headers['x-thithu-video'], installation); } catch { return reply(403, {error:'invalid'}); }
    if (Number(req.headers['content-length']) !== item.size) return reply(400, {error:'size'});
    if (busy) return reply(409, {error:'busy'});
    busy = true;
    let dir;
    try {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'thithu-video-'));
      const file = path.join(dir, 'upload.' + item.ext);
      const hash = createHash('sha256'); let received = 0;
      const measure = new Transform({transform(chunk, _, callback) {
        received += chunk.length;
        if (received > item.size) return callback(Error('size'));
        hash.update(chunk); callback(null, chunk);
      }});
      await pipeline(req, measure, fs.createWriteStream(file, {flags:'wx'}));
      if (received !== item.size || hash.digest('hex') !== item.hash) return reply(400, {error:'content'});
      const result = await publishVideo(dir, file, item, installation, gitPath);
      reply(200, {status:'published', ...result});
    } catch (error) { reply(503, {error:error.message === 'push-failed' ? 'push-failed' : 'publish-failed'}); }
    finally {
      busy = false;
      if (dir && path.dirname(dir) === path.resolve(os.tmpdir()) && path.basename(dir).startsWith('thithu-video-')) {
        try {fs.rmSync(dir, {recursive:true, force:true, maxRetries:3});} catch {}
      }
    }
  });
  server.requestTimeout = 60 * 60 * 1000;
  return server;
}
if (require.main === module) {
  prepareRuntime().then(ffmpeg=>{
    config.ffmpeg=ffmpeg;
    const server = createServer(config, publish, process.argv[2] || 'git');
    server.on('error', err => {console.error(err.code === 'EADDRINUSE' ? 'Ung dung dang chay o cong 49843.' : 'Khong mo duoc ung dung dang video.'); process.exitCode=1;});
    server.listen(config.port, '127.0.0.1', () => console.log('ThiThu | Dang video da san sang. Giu cua so nay mo, vao Video bai giang tren trang quan tri.'));
  }).catch(()=>{console.error('Chua tai duoc FFmpeg. Kiem tra Internet roi mo lai ung dung.');process.exitCode=1;});
}
module.exports = {config, MAX_BYTES, inspect, publish, createServer};
