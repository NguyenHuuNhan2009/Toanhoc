// Xuất ảnh bìa 3:4 (1080×1440, PNG + JPG) từ bia.js → ../to-ong-bia-3x4.png
const fs=require('node:fs'),puppeteer=require('puppeteer-core'),cp=require('node:child_process')
process.chdir(__dirname)
;(async()=>{
 const exe=process.env.CHROME||'/usr/bin/chromium'
 const b=await puppeteer.launch({executablePath:exe,headless:true,args:[...(process.getuid&&process.getuid()===0?['--no-sandbox']:[]),'--disable-gpu','--disable-dev-shm-usage']})
 try{
  const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.setContent('<!doctype html><canvas id="movie" width="1080" height="1920"></canvas>')
  for(const f of ['fonts','coastlines','main','room','world','end','eclipse','films','loi','episode','bia','timeline']){
   await p.addScriptTag({content:fs.readFileSync(f+'.js','utf8')+'\n//# sourceURL='+f+'.js'});if(errors.length)throw Error(f+': '+errors.join(', '))}
  await p.evaluate(()=>fontsReady)
  const png=await p.evaluate(()=>{selectFilm('bia');draw(0);const a=layer(1080,1440);a.getContext('2d').drawImage(movie,0,-BIA_Y);return a.toDataURL('image/png')})
  if(errors.length)throw Error(errors.join(', '))
  fs.writeFileSync('../to-ong-bia-3x4.png',Buffer.from(png.split(',')[1],'base64'))
  cp.execFileSync('ffmpeg',['-v','error','-y','-i','../to-ong-bia-3x4.png','-q:v','2','../to-ong-bia-3x4.jpg'])
  console.log('Đã xuất ../to-ong-bia-3x4.png và .jpg (1080×1440)')
 }finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exit(1)})
