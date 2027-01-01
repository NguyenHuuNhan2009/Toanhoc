'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {readVideoJSON,fetchVideoCatalog,VIDEO_CATALOG_ROWS} = require('../video-stream-sw.js');
const context = {window:{},TextDecoder,TextEncoder};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../lesson-library.js'),'utf8'),context);

for (const [name,read] of [['service worker',readVideoJSON],['video library',context.window.ExamLessonLibrary.readJSON]]) {
  test(name+' reads bounded UTF-8 JSON and cancels oversized streams',async()=>{
    const value={title:'Bài giảng tiếng Việt'};
    const bytes=new TextEncoder().encode(JSON.stringify(value));
    const response=new Response(new ReadableStream({start(controller){
      for(const byte of bytes)controller.enqueue(Uint8Array.of(byte));
      controller.close();
    }}));
    assert.equal(JSON.stringify(await read(response,bytes.length)),JSON.stringify(value));
    let cancelled=false;
    const oversized=new Response(new ReadableStream({
      start(controller){controller.enqueue(new Uint8Array(33));},
      cancel(){cancelled=true;},
    }));
    await assert.rejects(read(oversized,32),/response-size/);
    assert.equal(cancelled,true);
    let headerCancelled=false,readCalled=false;
    await assert.rejects(read({headers:new Headers({'Content-Length':'33'}),body:{
      cancel:async()=>{headerCancelled=true;},
      getReader(){readCalled=true;throw Error('should reject before reading');},
    }},32),/response-size/);
    assert.equal(headerCancelled,true);
    assert.equal(readCalled,false);
    await assert.rejects(read(new Response('{invalid'),32));
  });
}

test('Video catalog bounds rows and rejects invalid shapes before caching',async()=>{
  const url=new URL('https://example.test/videos/catalog.json');
  const fetcher=async(actual,options)=>{
    assert.equal(actual,url);
    assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.signal.aborted,false);
    return Response.json([{src:'lesson.mp4'}]);
  };
  assert.deepEqual(await fetchVideoCatalog(url,fetcher),[{src:'lesson.mp4'}]);
  for(const data of [{},[null],[{}],Array.from({length:VIDEO_CATALOG_ROWS+1},()=>({src:'x'}))])
    await assert.rejects(fetchVideoCatalog(url,async()=>Response.json(data)),/catalog/);
  await assert.rejects(fetchVideoCatalog(url,async()=>new Response('',{status:503})),/catalog/);
});
