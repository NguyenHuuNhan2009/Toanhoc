const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const E = require('../engine.js');
const source = fs.readFileSync(path.join(__dirname, '../scores.js'), 'utf8');
const exam = E.parseFileText(E.template, 'demo.txt');
const answers = exam.questions.map(q => q.answer);
const attempt = () => ({idx:'exam-test-first', examId:exam.id, started:1000, finished:2000,
  received:3000, auto:false, answers:structuredClone(answers), score:{points:1}, delivery:'pending'});

function context(fetch) {
  const win = new EventTarget(), doc = new EventTarget();
  doc.hidden = false;
  const storage = Object.create(null);
  Object.defineProperties(storage, {
    getItem:{value:key => storage[key] ?? null},
    setItem:{value:(key,value) => {storage[key]=String(value);}},
    removeItem:{value:key => {delete storage[key];}},
  });
  const timers = new Map();
  let timerId = 0;
  const scope = {window:win, document:doc, localStorage:storage, fetch, navigator:{onLine:true},
    AbortController, TextDecoder, setTimeout:fn => {timers.set(++timerId,fn);return timerId;}, clearTimeout:id => timers.delete(id)};
  vm.runInNewContext(source, scope);
  return {...scope, api:win.ExamScores, timers};
}
async function settled(predicate) {
  for (let n=0;n<30;n++) {if (predicate()) return;await new Promise(resolve => setImmediate(resolve));}
  assert.ok(predicate(), 'The score request should finish.');
}

test('Owner gradebook reads all pages and computes points from answers', async () => {
  const calls=[];
  const scope=context(async (url, opts) => {
    const route=new URL(url).pathname, body=JSON.parse(opts.body);
    calls.push({route,body,auth:opts.headers.Authorization});
    if (route==='/v1/state') return Response.json({revision:1});
    if (route==='/v1/roster') return Response.json({revision:2,snapshot:'directory-two'});
    if (route==='/v1/list') return Response.json({
      rows:body.after ? [{seq:2,attempt:'second'}] : [{seq:1,attempt:'first'}], more:!body.after,
    });
    throw Error('unexpected route');
  });
  const account={admin:true,results:{
    signScoreRequest:async route=>'owner-'+route,
    grantList:async page=>({revision:page.revision,snapshot:page.id,grants:[]}),
    openScore:async row=>({...attempt(),studentId:'student-one',idx:'exam-test-'+row.attempt}),
  }};
  const owner=scope.api.createOwner(account,[exam],E);
  await owner.register({revision:2,id:'directory-two'});
  const data=await owner.read();
  assert.equal(data.records.length,2);
  assert.equal(data.records[0].points,150);
  assert.equal(data.invalid,0);
  assert.deepEqual(calls.map(c=>c.route),['/v1/state','/v1/roster','/v1/list','/v1/list']);
  assert.ok(calls.every(c=>c.auth==='Bearer owner-'+c.route));
  assert.equal(calls[3].body.after,1);
});

test('A learner keeps an encrypted outbox offline and resumes after reconnecting', async () => {
  const calls=[], changes=[], past=[attempt()];
  let saved=0;
  const scope=context(async (url,opts) => {
    calls.push({url,opts});
    return Response.json({ok:true,attempt:JSON.parse(opts.body).attempt});
  });
  scope.navigator.onLine=false;
  const sender=scope.api.createSender({account:{admin:false,expires:Date.now()+60000,results:{
    tag:'student-locator',postToken:()=> 'session-token',
    prepare:async ()=>({attempt:'opaque-attempt',sealed:'encrypted-answers'}),
  }},prefix:'test.',visible:()=>true,allowed:id=>id===exam.id,getPast:()=>past,
    persistHistory:()=>saved++,onChange:(idx,value)=>changes.push(value)});
  await sender.enqueue(past[0]);
  assert.equal(calls.length,0);
  assert.equal(Object.keys(scope.localStorage).length,1);
  const cached=scope.localStorage[Object.keys(scope.localStorage)[0]];
  assert.ok(cached.includes('encrypted-answers'));
  assert.ok(!cached.includes('session-token') && !cached.includes('answers\":['));
  scope.navigator.onLine=true;
  scope.window.dispatchEvent(new Event('online'));
  await settled(()=>past[0].delivery==='sent');
  assert.equal(calls.length,1);
  assert.equal(calls[0].opts.headers.Authorization,'Bearer session-token');
  assert.equal(saved,1);
  assert.equal(Object.keys(scope.localStorage).length,0);
  assert.equal(changes.at(-1),'sent');
  sender.stop();
  assert.equal(scope.timers.size,0);
});

test('Signing out aborts submission and retains its outbox for the next login', async () => {
  const changes=[],past=[attempt()];
  let requestSignal;
  const scope=context((url,opts) => {
    requestSignal=opts.signal;
    return new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}));
  });
  const sender=scope.api.createSender({account:{admin:false,expires:Date.now()+60000,results:{
    tag:'locator',postToken:()=> 'temporary-token',prepare:async()=>({attempt:'attempt',sealed:'sealed'}),
  }},prefix:'test.',visible:()=>true,allowed:()=>true,getPast:()=>past,
    persistHistory:()=>assert.fail('An interrupted request cannot mark delivery complete.'),
    onChange:(idx,state)=>changes.push(state)});
  await sender.enqueue(past[0]);
  await settled(()=>!!requestSignal);
  sender.stop();
  const states=changes.length;
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(requestSignal.aborted,true);
  assert.equal(past[0].delivery,'pending');
  assert.equal(Object.keys(scope.localStorage).length,1);
  scope.window.dispatchEvent(new Event('online'));
  assert.equal(changes.length,states);
  assert.equal(scope.timers.size,0);
});

function ownerIn(scope, openScore = async () => {throw Error('invalid test record');}) {
  return scope.api.createOwner({admin:true,results:{
    signScoreRequest:async ()=>'owner-proof', grantList:async ()=>({}), openScore,
  }}, [exam], E);
}

test('Score downloads reject an oversized declared response before reading it', async () => {
  let pulls=0, cancelled=false;
  const scope=context(async ()=>new Response(new ReadableStream({
    pull(){pulls++;}, cancel(){cancelled=true;},
  }, {highWaterMark:0}), {headers:{'Content-Length':String(8*1024*1024+1)}}));
  await assert.rejects(ownerIn(scope).read(), /too large/);
  assert.equal(pulls,0);
  assert.equal(cancelled,true);
  assert.equal(scope.timers.size,0);
});

test('A chunked score response stops at the byte cap even without a size header', async () => {
  let pulls=0, cancelled=false;
  const chunk=new TextEncoder().encode(' '.repeat(512*1024));
  const scope=context(async ()=>new Response(new ReadableStream({
    pull(controller){pulls++;controller.enqueue(chunk);},
    cancel(){cancelled=true;},
  }, {highWaterMark:0})));
  await assert.rejects(ownerIn(scope).read(), /too large/);
  assert.equal(pulls,17);
  assert.equal(cancelled,true);
  assert.equal(scope.timers.size,0);
});

test('Score pagination requires a boolean continuation flag and stops endless pages', async () => {
  for (const more of [undefined, 'false', 1, {}, null]) {
    const scope=context(async ()=>Response.json({rows:[],more}));
    await assert.rejects(ownerIn(scope).read());
    assert.equal(scope.timers.size,0);
  }
  let pages=0;
  const scope=context(async ()=>Response.json({rows:[{seq:++pages,attempt:'test-'+pages}],more:true}));
  await assert.rejects(ownerIn(scope).read(), /page limit/);
  assert.equal(pages,100);
  assert.equal(scope.timers.size,0);
});

test('The outbox skips oversized or malformed packets and still sends valid entries', async () => {
  const submitted=[];
  const scope=context(async (url,opts)=>{
    const packet=JSON.parse(opts.body);submitted.push(packet);
    return Response.json({ok:true,attempt:packet.attempt});
  });
  const save=(id,packet)=>scope.localStorage.setItem('test.pending-score.exam-test-'+id,
    JSON.stringify({tag:'locator',packet}));
  save('large',{attempt:'large',sealed:'x'.repeat(64*1024+1)});
  save('empty',{attempt:'empty',sealed:''});
  save('longid',{attempt:'x'.repeat(129),sealed:'sealed'});
  save('valid',{attempt:'valid-attempt',sealed:'encrypted'});
  const sender=scope.api.createSender({account:{admin:false,expires:Date.now()+60000,results:{
    tag:'locator',postToken:()=> 'temporary-token',prepare:async()=>assert.fail('No history is pending.'),
  }},prefix:'test.',visible:()=>true,allowed:()=>true,getPast:()=>[],
    persistHistory:()=>{},onChange:()=>{}});
  sender.resume();
  await settled(()=>scope.localStorage.getItem('test.pending-score.exam-test-valid')===null);
  assert.deepEqual(submitted,[{attempt:'valid-attempt',sealed:'encrypted'}]);
  sender.stop();
  assert.equal(scope.timers.size,0);
});

test('An oversized newly prepared submission is not persisted or sent', async () => {
  let calls=0;
  const scope=context(async ()=>{calls++;throw Error('unexpected request');});
  const sender=scope.api.createSender({account:{admin:false,expires:Date.now()+60000,results:{
    tag:'locator',postToken:()=> 'temporary-token',
    prepare:async()=>({attempt:'attempt',sealed:'x'.repeat(64*1024+1)}),
  }},prefix:'test.',visible:()=>true,allowed:()=>true,getPast:()=>[],
    persistHistory:()=>{},onChange:()=>{}});
  await sender.enqueue(attempt());
  assert.equal(calls,0);
  assert.equal(Object.keys(scope.localStorage).length,0);
  sender.stop();
  assert.equal(scope.timers.size,0);
});
