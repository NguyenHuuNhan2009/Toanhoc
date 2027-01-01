// One local window owns the video helper and administrator companion.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createServer, config, publish } = require('./video-publisher.cjs');
const { prepareRuntime } = require('./video-runtime.cjs');
const gitPath = process.argv[2] || 'git';
const args = process.argv.slice(3);
for (const name of ['dong-bo.cjs', 'video-publisher.cjs', 'video-runtime.cjs', 'video-stream-sw.js', 'ThiThu-QuanTri.html']) {
  if (!fs.existsSync(path.join(__dirname, name))) {
    console.error('Thieu tep ' + name + '. Hay giai nen lai ca bo ThiThu-QuanTri.');
    process.exit(2);
  }
}
if (args.includes('--check-local')) {
  for (const name of ['dong-bo.cjs', 'video-publisher.cjs', 'video-runtime.cjs']) require(path.join(__dirname, name));
  console.log('OK | Bo quan tri, dong bo ma va dang video da du tep.');
  process.exit(0);
}
let helper = null, sync = null, closing = false;
function finish(code) {
  if (closing) return;
  closing = true;
  if (sync && sync.exitCode === null) sync.kill();
  if (helper) helper.close();
  process.exitCode = code;
}
process.once('SIGINT', () => finish(0));
process.once('SIGTERM', () => finish(0));
process.once('exit', () => { if (sync && sync.exitCode === null) sync.kill(); });
async function videoHelper() {
  if (args.includes('--check')) return;
  const server = createServer(config, publish, gitPath);
  await new Promise((resolve, reject) => {
    const failed = async error => {
      if (error.code !== 'EADDRINUSE') return reject(error);
      try {
        const response = await fetch('http://127.0.0.1:' + config.port + '/health', {
          headers: { Origin: 'http://127.0.0.1:49842' },
          signal: AbortSignal.timeout(3000), redirect: 'error',
        });
        const info = await response.json();
        if (!response.ok || info.service !== 'thithu-video-v2' || info.site !== config.site) throw Error();
        console.log('Tien ich dang video hien tai da san sang.');
        resolve();
      } catch {
        reject(Error('Cong video dang chay ban cu. Dong cua so dang video cu roi mo lai Mo-Quan-Tri.cmd.'));
      }
    };
    server.once('error', failed);
    server.listen(config.port, '127.0.0.1', () => {
      helper = server;
      server.removeListener('error', failed);
      server.on('error', error => { console.error('Tien ich video bi gian doan: ' + error.code); finish(1); });
      console.log('Dang video da san sang. Mot cua so nay phuc vu ca quan tri va video.');
      prepareRuntime().then(ffmpeg => {
        config.ffmpeg = ffmpeg;
        console.log('Da san sang tao them cac do phan giai.');
      }).catch(() => console.log('Chua tai duoc FFmpeg. Van co the dang video chat luong goc.'));
      resolve();
    });
  });
}
videoHelper().then(() => {
  if (closing) return;
  sync = spawn(process.execPath, [path.join(__dirname, 'dong-bo.cjs'), gitPath, ...args], {
    cwd: __dirname, stdio: 'inherit', windowsHide: true,
  });
  sync.once('error', () => { console.error('Khong khoi dong duoc trang quan tri.'); finish(1); });
  sync.once('exit', code => finish(code === 0 ? 0 : 1));
}).catch(error => { console.error(error.message); finish(1); });
