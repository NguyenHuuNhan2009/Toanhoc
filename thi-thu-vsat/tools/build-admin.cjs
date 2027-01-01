// Build only named public sources. The private owner JSON is never read or copied.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const support = path.join(__dirname, 'admin-support');
const output = path.resolve(root, '..', '..', 'deliverables');
const read = name => fs.readFileSync(path.join(root, name.split('?')[0]), 'utf8');
const auxiliary = name => fs.readFileSync(path.join(support, name), 'utf8');

function crc32(data) {
  let value = 0xffffffff;
  for (const byte of data) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  }
  return (value ^ 0xffffffff) >>> 0;
}
// Deterministic ZIP: exact allowlist, fixed timestamps, UTF-8 names, no directory walk.
function zip(files) {
  const body = [], directory = [];
  let offset = 0;
  for (const [name, content] of files) {
    const file = Buffer.from(name, 'utf8');
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content);
    const packed = zlib.deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const header = Buffer.alloc(30), central = Buffer.alloc(46);
    header.writeUInt32LE(0x04034b50); header.writeUInt16LE(20, 4); header.writeUInt16LE(0x800, 6);
    header.writeUInt16LE(8, 8); header.writeUInt16LE(33, 12); header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(packed.length, 18); header.writeUInt32LE(data.length, 22); header.writeUInt16LE(file.length, 26);
    central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x800, 8); central.writeUInt16LE(8, 10); central.writeUInt16LE(33, 14);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(packed.length, 20); central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(file.length, 28); central.writeUInt32LE(offset, 42);
    body.push(header, file, packed); directory.push(central, file);
    offset += header.length + file.length + packed.length;
  }
  const records = Buffer.concat(directory), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(files.size, 8); end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(records.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...body, records, end]);
}
function script(name) {
  name = name.split('?')[0];
  let code = read(name);
  if (name === 'login.js' && !code.includes('const desktop =')) {
    const needle = "  const fromFile = location.protocol === 'file:';";
    if (!code.includes(needle)) throw Error('Login integration anchor changed');
    code = code.replace(needle, needle + '\n' +
      '  const desktop = location.protocol === "http:" && location.hostname === "127.0.0.1" && document.body.dataset.admin === "1" && !!$(\'.local-admin-note[data-cmd-version="225"]\');\n' +
      '  if (desktop) $(".local-admin-note").innerHTML = "<strong>Quản trị trên máy</strong><p>Cấp mã, xem điểm và đăng video trong một cửa sổ. Giữ CMD mở khi lưu thay đổi.</p>";')
      .replace("$('.key-notice').textContent = fromFile", "$('.key-notice').textContent = fromFile || desktop");
  }
  new vm.Script(code, { filename: name });
  return '<script data-source="' + name + '">\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>';
}
function buildHtml() {
  if (!read('access.js').includes('signScoreRequest') || !read('app.js').includes('createGradebook') || !read('admin.js').includes('gradebook')) {
    throw Error('Required score features are missing; refusing an incomplete administrator package.');
  }
  let html = read('index.html');
  if (!html.includes('scores.js') || !html.includes('gradebook.js')) throw Error('Required score modules are missing from index.html');
  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => {
    let css = read(file);
    if (file.split('?')[0] === 'assets/katex.min.css' && !fs.existsSync(path.join(root, 'assets', 'fonts'))) css = auxiliary('katex-embedded.css');
    css = css.replace(/,url\(fonts\/[^)]*\.(?:woff|ttf)\) format\("[^"]+"\)/g, '')
      .replace(/url\((fonts\/[^)]+\.woff2)\)/g, (_, name) => 'url(data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'assets', name)).toString('base64') + ')');
    return '<style>\n' + css + '\n</style>';
  });
  html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
    const extra = file.split('?')[0] === 'pdf-view.js' ? ['assets/pdfjsWorker.js', 'assets/pdfjsLib.js', 'assets/mammoth.js'].map(script).join('\n') : '';
    return extra + script(file);
  });
  for (const name of ['mark.svg', 'books.svg', 'study-desk.svg']) {
    const image = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(root, 'assets', name)).toString('base64');
    html = html.replaceAll('assets/' + name, () => image);
  }
  html = html.replace('<body>', '<body data-admin="1">')
    .replace('<title>Đăng nhập | ThiThử V-SAT Toán</title>', '<title>Quản trị | ThiThử V-SAT Toán</title>')
    .replace(/<form id="admin-form"[^>]*>/, tag => tag + '\n<div class="local-admin-note" data-cmd-version="225"><strong>Quản trị trên máy</strong><p>Mở Mo-Quan-Tri.cmd để cấp mã, xem điểm và đăng video.</p></div>');
  const licenses = fs.readdirSync(path.join(root, 'assets')).filter(name => name.startsWith('LICENSE-')).sort()
    .map(name => name + '\n' + read('assets/' + name)).join('\n\n');
  html = html.replace('</body>', '<script type="text/plain" id="licenses">' + licenses.replace(/<\/script/gi, '<\\/script') + '</script>\n</body>');
  const hashes = [...html.matchAll(/<script data-source="[^"]+">([\s\S]*?)<\/script>/g)].map(([, code]) => "'sha256-" + createHash('sha256').update(code.replace(/\r\n?/g, '\n')).digest('base64') + "'");
  if (!hashes.length || html.includes('<script src=')) throw Error('Incomplete admin bundle');
  html = html.replace("script-src 'self';", 'script-src ' + hashes.join(' ') + ';');
  if (!html.includes('data-cmd-version="225"') || !html.includes('data-source="scores.js"') || !html.includes('data-source="lesson-library.js"')) throw Error('Required administrator feature missing');
  return html;
}
function desktopCompanion() {
  let source = auxiliary('dong-bo.cjs');
  const anchor = "      if (req.method === 'GET' && req.url === '/favicon.ico') return reply(204);";
  if (!source.includes(anchor)) throw Error('Desktop route anchor changed');
  source = source.replace(anchor, anchor + '\n' +
    "      if (req.method === 'GET' && req.url === '/video-stream-sw.js') {\n" +
    "        res.setHeader('Service-Worker-Allowed', '/');\n" +
    "        return reply(200, desktop.worker, 'text/javascript; charset=utf-8');\n      }")
    .replace('{ html, read: () => readDirect(config, gitPath) }', "{ html, worker: fs.readFileSync(path.join(__dirname, 'video-stream-sw.js'), 'utf8'), read: () => readDirect(config, gitPath) }")
    .replaceAll('&v=225', '&v=231');
  vm.compileFunction(source, ['exports', 'require', 'module', '__filename', '__dirname'], { filename: 'dong-bo.cjs' });
  return source;
}
function buildUploader() {
  const files = new Map(['Mo-Dang-Video.cmd', 'HUONG-DAN-DANG-VIDEO.txt', 'video-publisher.cjs', 'video-runtime.cjs']
    .map(name => [name, fs.readFileSync(path.join(__dirname, name))]));
  const archive = zip(files);
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'ThiThu-Dang-Video.zip'), archive);
  fs.writeFileSync(path.join(output, 'ThiThu-Dang-Video.zip'), archive);
  const manifest = [...files].map(([name, content]) => ({ name, bytes: content.length, sha256: createHash('sha256').update(content).digest('hex') }));
  fs.writeFileSync(path.join(output, 'video-manifest.json'), JSON.stringify({ files: manifest, archiveBytes: archive.length }, null, 2));
  console.log('Video uploader package:', archive.length, 'bytes;', files.size, 'allowlisted files.');
  return archive;
}
function main() {
  const html = buildHtml();
  const launcher = auxiliary('Mo-Quan-Tri.cmd').replace('set "THITHU_SYNC=%~dp0dong-bo.cjs"', 'set "THITHU_SYNC=%~dp0admin-launcher.cjs"')
    .replace('& $node --check $env:THITHU_SYNC', "& $node $env:THITHU_SYNC $git '--check-local'");
  const guide = '\uFEFFTHITHỬ · QUẢN TRỊ VÀ VIDEO\r\n\r\n' +
    '1. Giải nén cả bộ. Giữ tệp khóa JSON riêng đang có; gói này không chứa khóa.\r\n' +
    '2. Mở Mo-Quan-Tri.cmd. Chỉ cần cửa sổ này cho cấp mã, xem điểm và đăng video.\r\n' +
    '3. Chọn tệp khóa quản trị trên trang vừa mở và đăng nhập như trước.\r\n' +
    '4. Vào Video bài giảng > Tải video lên. Chọn tệp, nhập tiêu đề, mô tả và danh mục.\r\n' +
    '5. Giữ CMD và thẻ web mở khi tải. Mất mạng thì tiếp tục tải trong cùng thẻ.\r\n' +
    '6. Đợi trang xác nhận đã đăng. GitHub Pages cần thêm thời gian để cập nhật cho học sinh.\r\n\r\n' +
    'Ứng dụng không đặt mức trần tổng dung lượng video; tệp lớn được tải và lưu thành nhiều phần.\r\n' +
    'Thời gian tải, dung lượng đĩa, mạng và hạn mức của GitHub vẫn áp dụng.\r\n' +
    'Bản gốc được giữ nguyên. Các bản xem nhẹ hơn được tạo khi phù hợp với video.\r\n' +
    'Video, tiêu đề và danh mục được đăng công khai. Chỉ đăng nội dung bạn có quyền chia sẻ.\r\n\r\n' +
    'Nếu mở bản cũ: hoàn tất bản chờ rồi đóng CMD cũ và mở lại bộ mới.\r\n' +
    'Không thay hoặc gửi tệp khóa. Đăng xuất rồi đóng CMD sau khi quản trị xong.\r\n';
  const wrapper = '@echo off\r\nsetlocal EnableExtensions DisableDelayedExpansion\r\n' +
    'if not exist "%~dp0ThiThu-QuanTri\\Mo-Quan-Tri.cmd" (\r\n echo Hay giai nen ca bo ThiThu-QuanTri.zip vao day.\r\n pause\r\n exit /b 1\r\n)\r\n' +
    'call "%~dp0ThiThu-QuanTri\\Mo-Quan-Tri.cmd" %*\r\nendlocal & exit /b %ERRORLEVEL%\r\n';
  const files = new Map([
    ['Mo-Quan-Tri.cmd', wrapper],
    ['ThiThu-QuanTri/Mo-Quan-Tri.cmd', launcher],
    ['ThiThu-QuanTri/Kiem-Tra-Dong-Bo.cmd', auxiliary('Kiem-Tra-Dong-Bo.cmd')],
    ['ThiThu-QuanTri/Huong-dan.txt', guide],
    ['ThiThu-QuanTri/ThiThu-QuanTri.html', html],
    ['ThiThu-QuanTri/dong-bo.cjs', desktopCompanion()],
    ['ThiThu-QuanTri/admin-launcher.cjs', fs.readFileSync(path.join(__dirname, 'admin-launcher.cjs'))],
    ['ThiThu-QuanTri/video-publisher.cjs', fs.readFileSync(path.join(__dirname, 'video-publisher.cjs'))],
    ['ThiThu-QuanTri/video-runtime.cjs', fs.readFileSync(path.join(__dirname, 'video-runtime.cjs'))],
    ['ThiThu-QuanTri/video-stream-sw.js', fs.readFileSync(path.join(root, 'video-stream-sw.js'))],
  ]);
  fs.mkdirSync(output, { recursive: true });
  for (const [name, content] of files) {
    const target = path.join(output, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  const archive = zip(files);
  fs.writeFileSync(path.join(__dirname, 'ThiThu-QuanTri.zip'), archive);
  fs.writeFileSync(path.join(output, 'ThiThu-QuanTri.zip'), archive);
  const manifest = [...files].map(([name, content]) => ({ name, bytes: Buffer.byteLength(content), sha256: createHash('sha256').update(content).digest('hex') }));
  fs.writeFileSync(path.join(output, 'admin-manifest.json'), JSON.stringify({ files: manifest, archiveBytes: archive.length }, null, 2));
  console.log('Administrator package:', archive.length, 'bytes;', files.size, 'allowlisted files.');
  console.log('Staged:', path.join(output, 'ThiThu-QuanTri'));
  buildUploader();
}
if (require.main === module) {
  if (process.argv.includes('--video-only')) buildUploader();
  else main();
}
module.exports = { buildHtml, desktopCompanion, buildUploader, zip };
