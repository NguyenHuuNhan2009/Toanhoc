const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {generateKeyPairSync, sign, randomUUID, createHash} = require('node:crypto');
const {inspect, publish, createServer, MAX_BYTES} = require('../tools/video-publisher.cjs');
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
