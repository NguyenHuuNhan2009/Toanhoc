// Run on the owner's computer. Git handles GitHub sign-in; no credentials in the website.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFile} = require('node:child_process');
const {createPublicKey, verify, createHash} = require('node:crypto');
const {pipeline} = require('node:stream/promises');
const {Transform} = require('node:stream');
const {prepareRuntime, makeVariants} = require('./video-runtime.cjs');
const config = {
  site:'0c1fefff-a09b-4d26-afee-784a3ef4b372',
  publicKey:{kty:'EC',crv:'P-256',x:'vaa_UKZGt-50bRYxjdRib9jme8ffRtdxUx82DSXZWYQ',y:'F2cz2Wyvddy4kBVd1rX7dgV7YRnuyY2AIv_TRtrlOa8'},
  remote:'https://github.com/NguyenHuuNhan2009/Toanhoc.git',port:49843,
};
// Only requests and Git blobs have fixed limits; a video can span many of them.
const MAX_BYTES = Number.MAX_SAFE_INTEGER;
const DIRECT_BYTES = 95 * 1024 * 1024;
const PART_BYTES = 48 * 1024 * 1024;
const CHUNK_BYTES = 8 * 1024 * 1024;
const ZERO_HASH = '0'.repeat(64);
const origins = new Set(['https://nguyenhuunhan2009.github.io','http://127.0.0.1:49842']);
const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const identityFields = ['id','size','ext','title','description','category','duration','height'];
function inspect(token,installation=config,now=Date.now()) {
  if(typeof token!=='string' || token.length>6500)throw Error('invalid');
  const parts=token.split('.');
  if(parts.length!==3 || !parts.every(p=>/^[A-Za-z0-9_-]+$/.test(p)))throw Error('invalid');
  const [h,p,sig]=parts;
  const header=JSON.parse(Buffer.from(h,'base64url'));
  if(header.alg!=='ES256' || header.typ!=='thithu-video+jwt')throw Error('invalid');
  const key=createPublicKey({key:installation.publicKey,format:'jwk'});
  if(!verify('sha256',Buffer.from(h+'.'+p),{key,dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')))throw Error('invalid');
  const item=JSON.parse(Buffer.from(p,'base64url')),seconds=Math.floor(now/1000);
  if(item.iss!=='urn:thithu:'+installation.site || item.aud!=='thithu-vsat' ||
      !Number.isSafeInteger(item.iat) || !Number.isSafeInteger(item.exp) || item.iat>seconds+30 || item.iat<seconds-1200 || item.exp<=seconds || item.exp>item.iat+1200 ||
      !idPattern.test(item.id) || !/^[a-f0-9]{64}$/.test(item.hash) ||
      !Number.isSafeInteger(item.size) || item.size<1 || !['mp4','webm'].includes(item.ext) ||
      typeof item.title!=='string' || !item.title.trim() || item.title.length>160 ||
      typeof item.description!=='string' || item.description.length>1200 ||
      (item.category!==undefined && (typeof item.category!=='string' || item.category.length>80)) ||
      !Number.isFinite(item.duration) || item.duration<=0 || item.duration>86400 ||
      !Number.isInteger(item.height) || item.height<1 || item.height>16384 ||
      (item.upload!==undefined && item.upload!=='chunked-v2') ||
      (item.offset!==undefined && (!Number.isSafeInteger(item.offset) || item.offset<0 || item.offset>=item.size)))throw Error('invalid');
  return {...item,category:(item.category || 'Chưa phân loại').trim() || 'Chưa phân loại'};
}
function runner(dir,binary='git') {
  return (args,input)=>new Promise((resolve,reject)=>{
    const child=execFile(binary,['-c','user.name=ThiThu','-c','user.email=363506847+NguyenHuuNhan2009@users.noreply.github.com','-c','commit.gpgsign=false',...args],
      {cwd:dir,windowsHide:true,timeout:30*60*1000,maxBuffer:16*1024*1024,encoding:'utf8'},
      (error,out)=>error ? reject(Error(args[0]==='push' ? 'push-failed':'git-failed')) : resolve(out.trim()));
    child.stdin.on('error',()=>{});child.stdin.end(input);
  });
}
async function fileHash(file,start,end) {
  const hash=createHash('sha256');
  for await(const chunk of fs.createReadStream(file,{start,end}))hash.update(chunk);
  return hash.digest('hex');
}
async function publish(dir,file,item,installation=config,gitPath='git') {
  const git=runner(dir,gitPath);
  await git(['init','--bare','--quiet']);
  await git(['remote','add','origin',installation.remote]);
  await git(['config','remote.origin.promisor','true']);
  await git(['config','remote.origin.partialclonefilter','blob:none']);
  await git(['fetch','--no-tags','--depth=1','--filter=blob:none','origin','refs/heads/main']);
  const parent=await git(['rev-parse','FETCH_HEAD']);
  const catalogPath='thi-thu-vsat/videos/catalog.json';
  const present=await git(['ls-tree',parent,'--',catalogPath]);
  const catalog=present ? JSON.parse(await git(['show',parent+':'+catalogPath])) : [];
  if(!Array.isArray(catalog))throw Error('catalog-invalid');
  const prior=catalog.find(row=>row.id===item.id);
  if(prior) {
    if(prior.hash!==item.hash || prior.title!==item.title.trim() || prior.description!==item.description.trim() ||
       (prior.category || 'Chưa phân loại')!==(item.category || 'Chưa phân loại'))throw Error('conflict');
    return {commit:parent,id:item.id};
  }
  const byteSize=fs.statSync(file).size;
  if(byteSize!==item.size)throw Error('content');
  const directBytes=installation.directBytes ?? DIRECT_BYTES,partBytes=installation.partBytes ?? PART_BYTES;
  if(!Number.isSafeInteger(directBytes) || directBytes<1 || directBytes>DIRECT_BYTES || !Number.isSafeInteger(partBytes) || partBytes<1 || partBytes>PART_BYTES)throw Error('configuration');
  const media=[],parts=[];
  if(byteSize<=directBytes)media.push({src:item.id+'.'+item.ext,file});
  else {
    for(let start=0,index=1;start<byteSize;start+=partBytes,index++) {
      const size=Math.min(partBytes,byteSize-start),src=item.id+'-part-'+String(index).padStart(5,'0')+'.bin',output=path.join(dir,src);
      await pipeline(fs.createReadStream(file,{start,end:start+size-1}),fs.createWriteStream(output,{flags:'wx'}));
      media.push({src,file:output});parts.push({src,size});
    }
  }
  const variants=installation.ffmpeg ? await makeVariants(file,item,installation.ffmpeg,dir,DIRECT_BYTES) : [];
  const row={id:item.id,title:item.title.trim(),description:item.description.trim(),category:item.category || 'Chưa phân loại',duration:item.duration,
    src:item.id+'.'+item.ext,height:item.height,byteSize,mimeType:'video/'+item.ext,
    variants:variants.map(({file,...variant})=>variant),hash:item.hash,publishedAt:new Date().toISOString()};
  if(parts.length)row.parts=parts;
  catalog.unshift(row);
  const manifest=await git(['hash-object','-w','--stdin'],JSON.stringify(catalog,null,2)+'\n');
  await git(['read-tree',parent]);
  await git(['update-index','--add','--cacheinfo','100644,'+manifest+','+catalogPath]);
  for(const mediaFile of [...media,...variants]) {
    const object=await git(['hash-object','-w','--',mediaFile.file]);
    await git(['update-index','--add','--cacheinfo','100644,'+object+',thi-thu-vsat/videos/'+mediaFile.src]);
  }
  const tree=await git(['write-tree']);
  const commit=await git(['commit-tree',tree,'-p',parent],'Thêm video bài giảng: '+item.title.trim()+'\n');
  // Fast-forward only: concurrent website changes are never overwritten.
  await git(['push','origin',commit+':refs/heads/main']);
  return {commit,id:item.id};
}
function createServer(installation=config,publishVideo=publish,gitPath='git') {
  let publishing=false;
  const locks=new Set(),sessions=new Map(),jobs=new Set();
  const chunkBytes=installation.chunkBytes ?? CHUNK_BYTES;
  if(!Number.isSafeInteger(chunkBytes) || chunkBytes<1 || chunkBytes>CHUNK_BYTES)throw Error('configuration');
  const root=path.resolve(installation.uploadRoot || path.join(os.tmpdir(),'thithu-video-uploads-v2',installation.site));
  const sameIdentity=(a,b)=>identityFields.every(key=>a[key]===b[key]);
  function save(session) {
    const temp=path.join(session.dir,'state.next');
    fs.writeFileSync(temp,JSON.stringify({item:session.item,status:session.status,error:session.error,result:session.result}));
    fs.renameSync(temp,path.join(session.dir,'state.json'));
  }
  function find(item,create=false) {
    let session=sessions.get(item.id);
    if(!session) {
      const dir=path.join(root,item.id),state=path.join(dir,'state.json');
      if(fs.existsSync(state)) {
        const stored=JSON.parse(fs.readFileSync(state,'utf8'));
        session={...stored,dir,file:path.join(dir,'upload.'+stored.item.ext)};
        // An interrupted publish can be finalized again using the retained original.
        if(session.status==='publishing')session.status='uploading';
      } else if(create) {
        fs.mkdirSync(dir,{recursive:true});
        session={item:Object.fromEntries(identityFields.map(key=>[key,item[key]])),dir,file:path.join(dir,'upload.'+item.ext),status:'uploading'};
        // A previous interrupted initialization may already have created this file.
        fs.closeSync(fs.openSync(session.file,'a'));save(session);
      }
      if(session)sessions.set(item.id,session);
    }
    if(!session)throw Error('not-found');
    if(!sameIdentity(session.item,item))throw Error('conflict');
    return session;
  }
  const snapshot=session=>({id:session.item.id,status:session.status,offset:fs.existsSync(session.file) ? fs.statSync(session.file).size:session.item.size,chunkBytes,error:session.error,...session.result});
  async function finalize(session) {
    publishing=true;session.status='publishing';delete session.error;
    let work;
    try {
      save(session);
      const hash=await fileHash(session.file);
      work=fs.mkdtempSync(path.join(session.dir,'work-'));
      const result=await publishVideo(work,session.file,{...session.item,hash},installation,gitPath);
      session.result=result;session.status='published';save(session);
      try{fs.unlinkSync(session.file);}catch{}
    } catch(error) {
      session.status='failed';session.error=['push-failed','conflict','catalog-invalid','content'].includes(error.message) ? error.message : error.code==='ENOSPC' ? 'disk-full':'publish-failed';
      try{save(session);}catch{}
    } finally {
      publishing=false;
      if(work && path.dirname(work)===session.dir && path.basename(work).startsWith('work-')){try{fs.rmSync(work,{recursive:true,force:true,maxRetries:3});}catch{}}
    }
  }
  const server=http.createServer(async(req,res)=>{
    const reply=(status,body)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));}};
    if(req.headers.host!=='127.0.0.1:'+server.address().port || !origins.has(req.headers.origin))return reply(403,{error:'origin'});
    res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Vary','Origin');
    if(req.method==='OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods','GET, POST, PUT, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers','Content-Type, X-ThiThu-Video');
      res.setHeader('Access-Control-Allow-Private-Network','true');return reply(204,null);
    }
    if(req.method==='GET' && req.url==='/health')return reply(200,{service:'thithu-video-v2',site:installation.site,maxBytes:null,chunkBytes,resumable:true});
    const route=/^\/uploads(?:\/([a-f0-9-]{36})(\/complete)?)?$/.exec(req.url);
    if(!route && !(req.method==='POST' && req.url==='/videos'))return reply(404,{error:'not-found'});
    let item;
    try{item=inspect(req.headers['x-thithu-video'],installation);}catch{return reply(403,{error:'invalid'});}
    if(route) {
      if(item.upload!=='chunked-v2' || (route[1] && route[1]!==item.id))return reply(403,{error:'invalid'});
      const isChunk=req.method==='PUT' && route[1] && !route[2];
      if(!isChunk && (item.hash!==ZERO_HASH || item.offset!==undefined))return reply(403,{error:'invalid'});
      let session;
      try{session=find(item,req.method==='POST' && !route[1]);}catch(error){return reply(error.message==='not-found' ? 404:error.code==='ENOSPC' ? 507:409,{error:error.code==='ENOSPC' ? 'disk-full':error.message});}
      if(req.method==='POST' && !route[1])return reply(200,snapshot(session));
      if(req.method==='GET' && route[1] && !route[2])return reply(200,snapshot(session));
      if(req.method==='POST' && route[2]) {
        if(session.status==='published' || session.status==='publishing')return reply(session.status==='published' ? 200:202,snapshot(session));
        if(locks.has(item.id))return reply(409,{error:'busy'});
        if(fs.statSync(session.file).size!==item.size)return reply(409,{error:'incomplete',...snapshot(session)});
        if(publishing)return reply(409,{error:'busy'});
        const job=finalize(session).catch(()=>{});jobs.add(job);job.finally(()=>jobs.delete(job));
        return reply(202,snapshot(session));
      }
      if(!isChunk)return reply(405,{error:'method'});
      if(session.status==='published' || session.status==='publishing')return reply(409,{error:'already-complete',...snapshot(session)});
      const length=Number(req.headers['content-length']),offset=item.offset;
      if(!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || length<1 || length>chunkBytes || offset+length>item.size)return reply(400,{error:'size'});
      if(locks.has(item.id))return reply(409,{error:'busy'});
      const received=fs.statSync(session.file).size;
      if(offset>received || (offset<received && offset+length>received))return reply(409,{error:'offset',...snapshot(session)});
      locks.add(item.id);const temp=path.join(session.dir,'chunk.tmp');
      try {
        const hash=createHash('sha256');let count=0;
        const measure=new Transform({transform(chunk,_,callback){count+=chunk.length;if(count>length)return callback(Error('size'));hash.update(chunk);callback(null,chunk);}});
        await pipeline(req,measure,fs.createWriteStream(temp,{flags:'w'}));
        if(count!==length || hash.digest('hex')!==item.hash)return reply(400,{error:'content'});
        if(offset<received) {
          if(await fileHash(session.file,offset,offset+length-1)!==item.hash)return reply(409,{error:'conflict'});
        } else await pipeline(fs.createReadStream(temp),fs.createWriteStream(session.file,{flags:'a'}));
        session.status='uploading';delete session.error;save(session);return reply(200,snapshot(session));
      } catch(error){return reply(error.code==='ENOSPC' ? 507:400,{error:error.code==='ENOSPC' ? 'disk-full':'content'});}
      finally{locks.delete(item.id);try{fs.unlinkSync(temp);}catch{}}
    }
    // The legacy endpoint is limited to one Git blob; v2 accepts multipart originals.
    if(item.upload || item.size>DIRECT_BYTES)return reply(413,{error:'use-chunked-upload'});
    if(Number(req.headers['content-length'])!==item.size)return reply(400,{error:'size'});
    if(publishing)return reply(409,{error:'busy'});
    publishing=true;let dir;
    try {
      dir=fs.mkdtempSync(path.join(os.tmpdir(),'thithu-video-'));const file=path.join(dir,'upload.'+item.ext);
      const hash=createHash('sha256');let received=0;
      const measure=new Transform({transform(chunk,_,callback){received+=chunk.length;if(received>item.size)return callback(Error('size'));hash.update(chunk);callback(null,chunk);}});
      await pipeline(req,measure,fs.createWriteStream(file,{flags:'wx'}));
      if(received!==item.size || hash.digest('hex')!==item.hash)return reply(400,{error:'content'});
      const result=await publishVideo(dir,file,item,installation,gitPath);reply(200,{status:'published',...result});
    } catch(error){reply(503,{error:error.message==='push-failed' ? 'push-failed':'publish-failed'});}
    finally{publishing=false;if(dir && path.dirname(dir)===path.resolve(os.tmpdir()) && path.basename(dir).startsWith('thithu-video-')){try{fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});}catch{}}}
  });
  server.requestTimeout=60*60*1000;
  server.whenIdle=()=>Promise.allSettled([...jobs]);
  return server;
}
if(require.main===module) {
  const server=createServer(config,publish,process.argv[2] || 'git');
  server.on('error',error=>{console.error(error.code==='EADDRINUSE' ? 'Ung dung dang chay o cong 49843.':'Khong mo duoc ung dung dang video.');process.exitCode=1;});
  server.listen(config.port,'127.0.0.1',()=>console.log('ThiThu | Dang video da san sang. Giu cua so nay mo trong khi tai len va xuat ban.'));
  // Uploading the original also works before the optional transcoder has downloaded.
  prepareRuntime().then(ffmpeg=>{config.ffmpeg=ffmpeg;console.log('Da san sang tao them cac do phan giai.');})
    .catch(()=>console.log('Chua tai duoc FFmpeg. Van co the dang video chat luong goc.'));
}
module.exports={config,MAX_BYTES,DIRECT_BYTES,PART_BYTES,CHUNK_BYTES,ZERO_HASH,inspect,publish,createServer};
