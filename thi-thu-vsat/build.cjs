const fs = require('node:fs'),
  path = require('node:path');
const root = path.join(__dirname, '.');
const get = (s, txt = 'utf8') => fs.readFileSync(path.join(root, s.split('?')[0]), txt);
const save = (s, v) => fs.writeFileSync(path.join(root, s), v);
const E = require(path.join(root, 'engine.js'));
const Pdf = require(path.join(root, 'pdf-key.js'));
function asset(file, mime) {
  return 'data:' + mime + ';base64,' + get('assets/' + file, null).toString('base64');
}
const images = ['mark.svg', 'books.svg', 'study-desk.svg'];
let html = get('index.html');
const styles = (raw) => raw.replace(/,url\(fonts\/[^)]*\.(?:woff|ttf)\) format\("[^"]+"\)/g, '');
// Source-only checkouts use the same embedded font stylesheet as the admin bundle.
const katexStylesheet = fs.existsSync(path.join(root, 'assets', 'fonts'))
  ? 'assets/katex.min.css'
  : 'assets/katex-embedded.css';
const css = styles(get(katexStylesheet));
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => {
  const styles = (file === 'assets/katex.min.css' ? css : get(file)).replace(
    /url\((fonts\/[^)]+\.woff2)\)/g,
    (_, f) => 'url(' + asset(f, 'font/woff2') + ')',
  );
  return '<style>\n' + styles + '\n</style>';
});
function insertScript(file) {
  file = file.split('?')[0];
  const code = get(file).replace(/<\/script/gi, '<\\/script');
  return '<script data-source="' + file + '">\n' + code + '\n</script>';
}
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
  const extra =
    file.split('?')[0] === 'pdf-view.js'
      ? ['assets/pdfjsWorker.js', 'assets/pdfjsLib.js', 'assets/mammoth.js'].map(insertScript).join('\n')
      : '';
  return extra + insertScript(file);
});
for (const name of images) html = html.replaceAll('assets/' + name, () => asset(name, 'image/svg+xml'));
const licenses = fs
  .readdirSync(path.join(root, 'assets'))
  .filter((s) => s.startsWith('LICENSE-'))
  .map((file) => file + '\n' + get('assets/' + file).replace(/[ \t]+$/gm, ''))
  .join('\n\n');
html = html.replace(
  '</body>',
  () =>
    '<script type="text/plain" id="licenses">' +
    licenses.replace(/<\/script/gi, '<\\/script') +
    '</script>\n</body>',
);
// Hash the exact final script text after images are embedded. Browsers normalize CRLF.
const { createHash } = require('node:crypto');
const hashes = [...html.matchAll(/<script data-source="[^"]+">([\s\S]*?)<\/script>/g)].map(
  ([, code]) => "'sha256-" + createHash('sha256').update(code.replace(/\r\n?/g, '\n')).digest('base64') + "'",
);
if (!hashes.length || html.includes('<script src=')) throw Error('Không thể đóng gói tập lệnh ngoại tuyến.');
html = html.replace("script-src 'self';", 'script-src ' + hashes.join(' ') + ';');
// Media and catalog permissions are included in the source page CSP.
save('../ThiThu.html', html);
const adminHtml = html
  .replace('<body>', '<body data-admin="1">')
  .replace('<title>Đăng nhập | ThiThử V-SAT Toán</title>', '<title>Quản trị | ThiThử V-SAT Toán</title>')
  .replace(/<form id="admin-form"[^>]*>/, (tag) => tag + `
      <div class="local-admin-note"><strong>Bản quản trị dự phòng</strong>
        <p>Tệp này chỉ đồng bộ thủ công. Để tự đồng bộ, mở <b>Mo-Quan-Tri.cmd</b> rồi đăng nhập trên trang vừa mở.</p>
        <p>Chỉ chọn khóa trong gói quản trị riêng trên máy. Trang web công khai dành cho học sinh.</p>
      </div>`);
if (!adminHtml.includes('Bản quản trị dự phòng')) throw Error('Thiếu hướng dẫn quản trị.');
const privateOutput = path.resolve(root, '..', '..', 'deliverables');
fs.mkdirSync(privateOutput, { recursive: true });
fs.writeFileSync(path.join(privateOutput, 'ThiThu-QuanTri-du-phong.html'), adminHtml);
save('../De-luyen-VSAT-07.html', html.replace('<body>', '<body data-exam="07">'));
fs.mkdirSync(path.join(root, 'mau'), { recursive: true });
save('mau/De-mau.txt', '\uFEFF' + E.template.replace(/\n/g, '\r\n'));
save('mau/De-mau.json', JSON.stringify(E.parseFileText(E.template), null, 2));
save('mau/Dap-an-cho-PDF.txt', '\uFEFF' + Pdf.template.replace(/\n/g, '\r\n'));
console.log('Standalone HTML:', Buffer.byteLength(html), 'bytes.');
