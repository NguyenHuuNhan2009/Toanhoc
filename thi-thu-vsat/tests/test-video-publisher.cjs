const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {generateKeyPairSync, sign, randomUUID, createHash} = require('node:crypto');
const {inspect, publish, createServer, MAX_BYTES} = require('../../../private-admin/video-publisher.cjs');
function fixture() {
  const {publicKey, privateKey} = generateKeyPairSync('ec',{namedCurve:'P-256'});
  const installation = {site:randomUUID(),publicKey:publicKey.export({format:'jwk'})};
  const content = Buffer.from('synthetic video fixture');
  const item = {id:randomUUID(),hash:createHash('sha256').update(content).digest('hex'),size:content.length,title:'Đạo hàm <b> & bài tập',description:'Mô tả bài giảng',duration:123,ext:'mp4',height:1080};
  const token = (changes={}) => {
    const now = Math.floor(Date.now()/1000);
    const h = Buffer.from(JSON.stringify({alg:'ES256',typ:'thithu-video+jwt'})).toString('base64url');
    const p = Buffer.from(JSON.stringify({iss:'urn:thithu:'+installation.site,aud:'thithu-vsat',iat:now,exp:now+1200,...item,...changes})).toString('base64url');
    return h+'.'+p+'.'+sign('sha256',Buffer.from(h+'.'+p),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');
  };
  return {installation,content,item,token};
}
test('Owner video metadata round-trips and invalid or expired requests are rejected',()=>{
  const f = fixture();
  assert.equal(inspect(f.token(),f.installation).title,f.item.title);
  for (const change of [{size:MAX_BYTES+1},{title:''},{ext:'html'},{duration:Infinity},{exp:1},{id:'../../file'},{hash:'wrong'}]) assert.throws(()=>inspect(f.token(change),f.installation));
  assert.throws(()=>inspect(fixture().token(),f.installation));
});
test('HTTP upload requires owner proof and preserves exact video bytes',async t=>{
  const f = fixture();let calls=0;
  const server = createServer(f.installation,async(_dir,file,item)=>{calls++;assert.deepEqual(fs.readFileSync(file),f.content);assert.equal(item.title,f.item.title);return {commit:'abc',id:item.id};});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const endpoint = 'http://127.0.0.1:'+server.address().port;
  const origin = 'https://nguyenhuunhan2009.github.io';
  assert.equal((await fetch(endpoint+'/health',{headers:{Origin:'https://example.com'}})).status,403);
  assert.equal((await fetch(endpoint+'/health',{headers:{Origin:origin}})).status,200);
  assert.equal((await fetch(endpoint+'/videos',{method:'POST',headers:{Origin:origin},body:f.content})).status,403);
  const response = await fetch(endpoint+'/videos',{method:'POST',headers:{Origin:origin,'X-ThiThu-Video':f.token()},body:f.content});
  assert.equal(response.status,200);assert.equal((await response.json()).status,'published');assert.equal(calls,1);
  const damaged = await fetch(endpoint+'/videos',{method:'POST',headers:{Origin:origin,'X-ThiThu-Video':f.token()},body:Buffer.alloc(f.content.length)});
  assert.equal(damaged.status,400);assert.equal(calls,1);
});

test('Video helper rejects forged hosts and keeps disk failures private without terminating the server',async t=>{
  const f=fixture(),root=fs.mkdtempSync(path.join(os.tmpdir(),'thithu-helper-security-'));
  const uploadRoot=path.join(root,'private-upload-location');
  fs.writeFileSync(uploadRoot,'not a directory');
  const server=createServer({...f.installation,uploadRoot});
  const base=await listen(server),origin='https://nguyenhuunhan2009.github.io';
  t.after(async()=>{await close(server);fs.rmSync(root,{recursive:true,force:true,maxRetries:3});});
  for(const value of [undefined,'null','https://attacker.example']) {
    const response=await fetch(base+'/health',{headers:value===undefined ? {}:{Origin:value}});
    assert.equal(response.status,403);
  }
  const forged=await new Promise((resolve,reject)=>{
    const req=require('node:http').get(base+'/health',{headers:{Origin:origin,Host:'attacker.example'}},res=>{res.resume();resolve(res.statusCode);});
    req.on('error',reject);
  });
  assert.equal(forged,403);
  const headers={Origin:origin,'X-ThiThu-Video':f.token({upload:'chunked-v2',hash:'0'.repeat(64)})};
  const response=await fetch(base+'/uploads',{method:'POST',headers});
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{error:'storage-failed'});
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  assert.equal(response.headers.get('cache-control'),'no-store');
  fs.unlinkSync(uploadRoot);
  assert.equal((await fetch(base+'/uploads',{method:'POST',headers})).status,200);
  fs.unlinkSync(path.join(uploadRoot,f.item.id,'upload.mp4'));
  const missing=await fetch(base+'/uploads/'+f.item.id,{headers});
  assert.equal(missing.status,503);
  assert.deepEqual(await missing.json(),{error:'service-unavailable'});
  const completed=await fetch(base+'/uploads/'+f.item.id+'/complete',{method:'POST',headers});
  assert.equal(completed.status,503);
  assert.equal((await fetch(base+'/health',{headers:{Origin:origin}})).status,200);
});
test('Publishing updates only video and catalog, preserves website changes, and retries without duplicates',async()=>{
  const f = fixture(), root = fs.mkdtempSync(path.join(os.tmpdir(),'thithu-video-test-'));
  const git = (cwd,args,input) => execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.com',...args],{cwd,encoding:'utf8',input,windowsHide:true,stdio:['pipe','pipe','pipe']}).trim();
  try {
    const remote=path.join(root,'remote.git'),seed=path.join(root,'seed');fs.mkdirSync(seed);
    git(root,['init','--bare',remote]);git(seed,['init','-b','main']);fs.writeFileSync(path.join(seed,'index.html'),'original website');
    git(seed,['add','.']);git(seed,['commit','-m','initial']);git(seed,['push',remote,'HEAD:main']);
    const upload = async () => {const dir=fs.mkdtempSync(path.join(root,'upload-'));const file=path.join(dir,'clip.mp4');fs.writeFileSync(file,f.content);return publish(dir,file,f.item,{...f.installation,remote});};
    const first = await upload();
    const catalog=JSON.parse(git(remote,['show','main:thi-thu-vsat/videos/catalog.json']));
    assert.equal(catalog.length,1);assert.equal(catalog[0].title,f.item.title);
    assert.equal(git(remote,['show','main:index.html']),'original website');
    const retry=await upload();assert.equal(retry.commit,first.commit);
    assert.equal(JSON.parse(git(remote,['show','main:thi-thu-vsat/videos/catalog.json'])).length,1);
    assert.equal(git(remote,['show','main:thi-thu-vsat/videos/'+f.item.id+'.mp4']),f.content.toString());
  } finally {fs.rmSync(root,{recursive:true,force:true,maxRetries:3});}
});


const {ZERO_HASH,DIRECT_BYTES} = require('../../../private-admin/video-publisher.cjs');
async function listen(server) {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return 'http://127.0.0.1:'+server.address().port;
}
const close = server=>new Promise(resolve=>server.close(resolve));

test('Resumable chunks require signed hashes, survive a restart, and publish exact original bytes once',async t=>{
  const f=fixture(),root=fs.mkdtempSync(path.join(os.tmpdir(),'thithu-chunks-test-'));
  const installation={...f.installation,uploadRoot:root,chunkBytes:8};
  let calls=0;
  const publisher=async(_dir,file,item)=>{
    calls++;assert.deepEqual(fs.readFileSync(file),f.content);assert.equal(item.hash,f.item.hash);assert.equal(item.category,'Đại số');
    return {id:item.id,commit:'saved'};
  };
  let server=createServer(installation,publisher),base=await listen(server);
  t.after(async()=>{await server.whenIdle();await close(server);fs.rmSync(root,{recursive:true,force:true,maxRetries:3});});
  const origin='https://nguyenhuunhan2009.github.io',route='/uploads/'+f.item.id;
  const request=(method,url,body,changes={})=>fetch(base+url,{method,headers:{Origin:origin,'X-ThiThu-Video':f.token({upload:'chunked-v2',category:'Đại số',hash:ZERO_HASH,...changes})},body});
  const chunk=(start,end)=>{const body=f.content.subarray(start,end);return request('PUT',route,body,{offset:start,hash:createHash('sha256').update(body).digest('hex')});};
  const preflight=await fetch(base+route,{method:'OPTIONS',headers:{Origin:origin}});
  assert.match(preflight.headers.get('access-control-allow-methods'),/PUT/);
  assert.equal((await request('POST','/uploads')).status,200);
  assert.equal((await fetch(base+route,{headers:{Origin:origin}})).status,403);
  assert.equal((await chunk(8,16)).status,409,'out of order chunk is rejected');
  assert.equal((await request('PUT',route,Buffer.alloc(8),{offset:0,hash:createHash('sha256').update(f.content.subarray(0,8)).digest('hex')})).status,400,'changed bytes are rejected');
  assert.equal((await (await request('GET',route)).json()).offset,0);
  assert.equal((await (await chunk(0,8)).json()).offset,8);
  assert.equal((await (await chunk(0,8)).json()).offset,8,'repeated chunk does not append twice');
  assert.equal((await request('POST','/uploads',undefined,{title:'Another lesson'})).status,409);
  assert.equal((await request('POST',route+'/complete')).status,409,'partial upload cannot publish');
  await close(server);
  server=createServer(installation,publisher);base=await listen(server);
  assert.equal((await (await request('POST','/uploads')).json()).offset,8,'disk state resumes after process restart');
  assert.equal((await (await chunk(8,16)).json()).offset,16);
  assert.equal((await (await chunk(16,f.content.length)).json()).offset,f.content.length);
  const completed=await request('POST',route+'/complete');assert.equal(completed.status,202);
  await server.whenIdle();
  const state=await (await request('GET',route)).json();assert.equal(state.status,'published');assert.equal(state.commit,'saved');
  assert.equal((await request('POST',route+'/complete')).status,200);assert.equal(calls,1);
  await close(server);server=createServer(installation,publisher);base=await listen(server);
  assert.equal((await (await request('POST','/uploads')).json()).status,'published','published receipt also persists');
});

test('A failed publish retains completed bytes and can be retried without uploading again',async t=>{
  const f=fixture(),root=fs.mkdtempSync(path.join(os.tmpdir(),'thithu-retry-test-'));
  let calls=0;
  const server=createServer({...f.installation,uploadRoot:root},async(_dir,file)=>{
    calls++;assert.deepEqual(fs.readFileSync(file),f.content);if(calls===1)throw Error('push-failed');return {id:f.item.id,commit:'retry'};
  });
  const base=await listen(server),route='/uploads/'+f.item.id,origin='http://127.0.0.1:49842';
  t.after(async()=>{await server.whenIdle();await close(server);fs.rmSync(root,{recursive:true,force:true,maxRetries:3});});
  const request=(method,url,body,changes={})=>fetch(base+url,{method,headers:{Origin:origin,'X-ThiThu-Video':f.token({upload:'chunked-v2',hash:ZERO_HASH,...changes})},body});
  await request('POST','/uploads');
  await request('PUT',route,f.content,{offset:0,hash:f.item.hash});
  await request('POST',route+'/complete');await server.whenIdle();
  const failed=await (await request('GET',route)).json();assert.equal(failed.status,'failed');assert.equal(failed.error,'push-failed');assert.equal(failed.offset,f.content.length);
  await request('POST',route+'/complete');await server.whenIdle();
  assert.equal((await (await request('GET',route)).json()).status,'published');assert.equal(calls,2);
});

test('Large videos have no application total-size cap while the legacy endpoint points to chunks',async t=>{
  const f=fixture(),root=fs.mkdtempSync(path.join(os.tmpdir(),'thithu-large-test-'));
  const server=createServer({...f.installation,uploadRoot:root});const base=await listen(server);
  t.after(async()=>{await close(server);fs.rmSync(root,{recursive:true,force:true,maxRetries:3});});
  const size=3*1024*1024*1024,origin='https://nguyenhuunhan2009.github.io';
  const token=f.token({size,upload:'chunked-v2',hash:ZERO_HASH});
  assert.equal(inspect(token,f.installation).size,size);
  const response=await fetch(base+'/uploads',{method:'POST',headers:{Origin:origin,'X-ThiThu-Video':token}});
  assert.equal(response.status,200);assert.equal((await response.json()).offset,0);
  const health=await (await fetch(base+'/health',{headers:{Origin:origin}})).json();assert.equal(health.maxBytes,null);assert.equal(health.resumable,true);
  const legacy=await fetch(base+'/videos',{method:'POST',headers:{Origin:origin,'X-ThiThu-Video':f.token({size:DIRECT_BYTES+1})}});
  assert.equal(legacy.status,413);assert.equal((await legacy.json()).error,'use-chunked-upload');
});

test('Large published originals split into ordered parts and reproduce every original byte',async()=>{
  const f=fixture(),root=fs.mkdtempSync(path.join(os.tmpdir(),'thithu-parts-test-'));
  const git=(cwd,args,input)=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.com',...args],{cwd,input,windowsHide:true,stdio:['pipe','pipe','pipe']});
  try {
    const remote=path.join(root,'remote.git'),seed=path.join(root,'seed');fs.mkdirSync(seed);
    git(root,['init','--bare',remote]);git(seed,['init','-b','main']);fs.writeFileSync(path.join(seed,'index.html'),'website');
    git(seed,['add','.']);git(seed,['commit','-m','initial']);git(seed,['push',remote,'HEAD:main']);
    const dir=fs.mkdtempSync(path.join(root,'upload-')),file=path.join(dir,'clip.mp4');fs.writeFileSync(file,f.content);
    await publish(dir,file,{...f.item,category:'Hình học'},{...f.installation,remote,directBytes:8,partBytes:6});
    const [row]=JSON.parse(git(remote,['show','main:thi-thu-vsat/videos/catalog.json']).toString());
    assert.equal(row.category,'Hình học');assert.equal(row.byteSize,f.content.length);assert.equal(row.mimeType,'video/mp4');
    assert.equal(row.parts.length,4);assert.equal(row.parts[0].src,f.item.id+'-part-00001.bin');assert.ok(row.parts.every(part=>part.size<=6));
    const reconstructed=Buffer.concat(row.parts.map(part=>git(remote,['show','main:thi-thu-vsat/videos/'+part.src])));
    assert.deepEqual(reconstructed,f.content);
    assert.equal(git(remote,['show','main:index.html']).toString(),'website');
    assert.equal(git(remote,['ls-tree','main','--','thi-thu-vsat/videos/'+row.src]).length,0,'no oversized original Git blob');
  } finally {fs.rmSync(root,{recursive:true,force:true,maxRetries:3});}
});

test('An interrupted chunk never advances the stored offset or damages a retry',async t=>{
  const f=fixture(),root=fs.mkdtempSync(path.join(os.tmpdir(),'thithu-interrupted-test-'));
  const server=createServer({...f.installation,uploadRoot:root,chunkBytes:8});
  const base=await listen(server),route='/uploads/'+f.item.id,origin='https://nguyenhuunhan2009.github.io';
  t.after(async()=>{await close(server);fs.rmSync(root,{recursive:true,force:true,maxRetries:3});});
  const headers=changes=>({Origin:origin,'X-ThiThu-Video':f.token({upload:'chunked-v2',hash:ZERO_HASH,...changes})});
  await fetch(base+'/uploads',{method:'POST',headers:headers()});
  const body=f.content.subarray(0,8),hash=createHash('sha256').update(body).digest('hex');
  await new Promise(resolve=>{
    const request=require('node:http').request(base+route,{method:'PUT',headers:{...headers({offset:0,hash}),'Content-Length':8}});
    request.on('error',()=>{});request.on('close',resolve);
    request.write(body.subarray(0,4));
    setTimeout(()=>request.destroy(),20);
  });
  for(let i=0;i<20 && fs.existsSync(path.join(root,f.item.id,'chunk.tmp'));i++)await new Promise(resolve=>setTimeout(resolve,10));
  const state=await (await fetch(base+route,{headers:headers()})).json();
  assert.equal(state.offset,0);
  const retry=await fetch(base+route,{method:'PUT',headers:headers({offset:0,hash}),body});
  assert.equal(retry.status,200);assert.equal((await retry.json()).offset,8);
  assert.deepEqual(fs.readFileSync(path.join(root,f.item.id,'upload.mp4')),body);
});

test('Publishing locks a completed upload and serializes two lessons without losing bytes',async t=>{
  const f=fixture(),root=fs.mkdtempSync(path.join(os.tmpdir(),'thithu-concurrent-test-'));
  let release,calls=0;const pending=new Promise(resolve=>{release=resolve;});
  const server=createServer({...f.installation,uploadRoot:root},async(_dir,file,item)=>{
    calls++;assert.deepEqual(fs.readFileSync(file),f.content);if(calls===1)await pending;return {id:item.id,commit:'saved-'+calls};
  });
  const base=await listen(server),origin='https://nguyenhuunhan2009.github.io',other=randomUUID();
  t.after(async()=>{release();await server.whenIdle();await close(server);fs.rmSync(root,{recursive:true,force:true,maxRetries:3});});
  const request=(id,method,suffix='',body,changes={})=>fetch(base+(suffix==='new' ? '/uploads':'/uploads/'+id+suffix),{method,headers:{Origin:origin,'X-ThiThu-Video':f.token({id,upload:'chunked-v2',hash:ZERO_HASH,...changes})},body});
  for(const id of [f.item.id,other]) {
    assert.equal((await request(id,'POST','new')).status,200);
    assert.equal((await request(id,'PUT','',f.content,{offset:0,hash:f.item.hash})).status,200);
  }
  assert.equal((await request(f.item.id,'POST','/complete')).status,202);
  assert.equal((await (await request(f.item.id,'GET')).json()).status,'publishing');
  assert.equal((await request(f.item.id,'PUT','',f.content,{offset:0,hash:f.item.hash})).status,409);
  assert.equal((await request(f.item.id,'POST','/complete')).status,202);
  assert.equal((await request(other,'POST','/complete')).status,409);
  assert.equal(calls,1);
  release();await server.whenIdle();
  assert.equal((await request(other,'POST','/complete')).status,202);
  await server.whenIdle();
  assert.equal((await (await request(other,'GET')).json()).status,'published');assert.equal(calls,2);
});

test('Packaged administrator serves its stream worker with the required local scope',async t=>{
  const {desktopCompanion}=require('../../../private-admin/build-admin.cjs');
  const Module=require('node:module'),filename=path.resolve(__dirname,'../../../private-admin/admin-support/dong-bo.cjs');
  const companion=new Module(filename,module);companion.filename=filename;companion.paths=Module._nodeModulePaths(path.dirname(filename));
  companion._compile(desktopCompanion(),filename);
  const worker="self.addEventListener('fetch', () => {});";
  const server=companion.exports.createServer(fixture().installation,async()=>{throw Error('unexpected publish');},{html:'admin',worker,read:()=>{throw Error('unexpected read');}});
  const base=await listen(server);t.after(()=>close(server));
  const response=await fetch(base+'/video-stream-sw.js');
  assert.equal(response.status,200);assert.equal(response.headers.get('service-worker-allowed'),'/');
  assert.match(response.headers.get('content-type'),/^text\/javascript/);assert.equal(await response.text(),worker);
  assert.equal((await fetch(base+'/video-stream-sw.js?arbitrary=path')).status,403);
});
