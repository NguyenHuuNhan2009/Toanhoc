// Đóng gói phông Be Vietnam Pro (giấy phép OFL) thành fonts.js để Studio.html và render.cjs
// dùng được mà không cần máy chủ. Chạy lại sau khi đổi độ đậm: node phong.cjs
const fs=require('node:fs'),path=require('node:path')
process.chdir(__dirname)
const dir='node_modules/@fontsource/be-vietnam-pro',faces=[]
for(const w of [500,700,800]){
 const css=fs.readFileSync(path.join(dir,w+'.css'),'utf8')
 for(const block of css.split('@font-face').slice(1)){
  const file=block.match(/url\(\.\/files\/([^)]+\.woff2)\)/)[1],range=block.match(/unicode-range:\s*([^;]+);/)[1].trim()
  if(!/latin|vietnamese/.test(file))continue
  faces.push([w,range,fs.readFileSync(path.join(dir,'files',file)).toString('base64')])
 }
}
fs.writeFileSync('fonts.js','// Tự sinh bởi phong.cjs — Be Vietnam Pro, SIL Open Font License 1.1\nconst fontsReady=Promise.all('+JSON.stringify(faces)+'.map(([w,r,b])=>{const f=new FontFace("Be Vietnam Pro",Uint8Array.from(atob(b),c=>c.charCodeAt(0)),{weight:String(w),unicodeRange:r});document.fonts.add(f);return f.load()}))\n')
console.log('fonts.js',faces.length,'mặt chữ',(fs.statSync('fonts.js').size/1024).toFixed(0)+' KB')
