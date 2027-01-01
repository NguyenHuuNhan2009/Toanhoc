'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFile} = require('node:child_process');
const {createHash} = require('node:crypto');
const archiveURL = 'https://files.pythonhosted.org/packages/d9/07/73b19acba7237928a8199c5526d9370b842bf51db457c4cbe835d7d2b9cd/imageio_ffmpeg-0.8.2-py3-none-win_amd64.whl';
const archiveHash = 'c5d528e1daa9c17c71d7a600c31e1a0983ca739a20dd014159b2b7431b0b1ea7';
function run(binary, args, options={}) {
  return new Promise((resolve,reject)=>execFile(binary,args,{windowsHide:true,timeout:30*60*1000,maxBuffer:2*1024*1024,...options},(error,out,err)=>error?reject(Object.assign(Error('video-processing-failed'),{detail:String(err).slice(0,2000)})):resolve(out)));
}
async function prepareRuntime(directory=__dirname) {
  const runtime=path.join(directory,'ffmpeg-runtime');
  const binary=path.join(runtime,'ffmpeg.exe');
  if(fs.existsSync(binary))return binary;
  if(process.platform!=='win32')throw Error('Windows runtime required');
  console.log('Lan dau: dang tai bo xu ly video FFmpeg (khoang 38 MB). Vui long cho...');
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'thithu-ffmpeg-'));
  try {
    const response=await fetch(archiveURL,{signal:AbortSignal.timeout(180000)});
    if(!response.ok)throw Error('runtime-download-failed');
    const data=Buffer.from(await response.arrayBuffer());
    if(createHash('sha256').update(data).digest('hex')!==archiveHash)throw Error('runtime-integrity');
    const archive=path.join(temp,'ffmpeg.zip'),expanded=path.join(temp,'expanded');
    fs.writeFileSync(archive,data);
    await run(path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),
      ['-NoLogo','-NoProfile','-NonInteractive','-Command','Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($env:THITHU_VIDEO_ZIP, $env:THITHU_VIDEO_EXPAND)'],
      {env:{...process.env,THITHU_VIDEO_ZIP:archive,THITHU_VIDEO_EXPAND:expanded}});
    const binaries=path.join(expanded,'imageio_ffmpeg','binaries');
    const name=fs.readdirSync(binaries).find(name=>name.startsWith('ffmpeg-')&&name.endsWith('.exe'));
    if(!name)throw Error('runtime-missing');
    fs.mkdirSync(runtime,{recursive:true});
    fs.copyFileSync(path.join(binaries,name),binary);
    fs.writeFileSync(path.join(runtime,'SOURCE.txt'),'FFmpeg bundled by imageio-ffmpeg 0.8.2. Source and licenses: https://github.com/imageio/imageio-ffmpeg and https://ffmpeg.org/legal.html');
    return binary;
  } finally {if(path.dirname(temp)===path.resolve(os.tmpdir())&&path.basename(temp).startsWith('thithu-ffmpeg-'))fs.rmSync(temp,{recursive:true,force:true,maxRetries:3});}
}
async function makeVariants(file,item,binary,directory,maxBytes) {
  const variants=[];
  for(const height of [360,480,720]) {
    if(height>=item.height)continue;
    const name=item.id+'-'+height+'.mp4',output=path.join(directory,name);
    console.log('Dang tao ban '+height+'p...');
    try {
      await run(binary,['-hide_banner','-loglevel','error','-nostdin','-y','-i',file,'-map','0:v:0','-map','0:a:0?',
        '-vf','scale=-2:'+height,'-c:v','libx264','-preset','veryfast','-crf','27','-threads','2','-c:a','aac','-b:a','64k','-movflags','+faststart',output]);
      if(fs.statSync(output).size<=maxBytes)variants.push({label:height+'p',height,src:name,file:output});
      else fs.unlinkSync(output);
    } catch {
      // A smaller version is optional; its failure must not discard the original.
      try {fs.unlinkSync(output);} catch {}
      console.log('Bo qua ban '+height+'p. Video goc van duoc giu nguyen.');
    }
  }
  return variants;
}
module.exports={prepareRuntime,makeVariants};
