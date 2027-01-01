const {test} = require('node:test');
const assert = require('node:assert/strict');
const {videoManifest,videoResponse} = require('../video-stream-sw.js');

const id = '12345678-1234-1234-1234-123456789abc';
const original = Buffer.from('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ');
const chunks = [original.subarray(0,7),original.subarray(7,19),original.subarray(19)];
const manifest = {
  id,src:id+'.mp4',byteSize:original.length,
  parts:chunks.map((part,i)=>({src:id+'-part-'+String(i+1).padStart(5,'0')+'.bin',size:part.length})),
};
const mediaBase = 'https://example.test/videos/';
const request = (range,method='GET')=>new Request('https://example.test/video-stream/'+manifest.src,{
  method,headers:range?{Range:range}:{},
});
function mediaFetch(ignoresRange) {
  return async (url,options)=>{
    const index = manifest.parts.findIndex(part=>url===mediaBase+part.src);
    assert.ok(index>=0,'requests only the listed video parts');
    const data = chunks[index];
    const [,startText,endText] = /^bytes=(\d+)-(\d+)$/.exec(options.headers.Range);
    const start = Number(startText),end = Number(endText);
    assert.ok(start>=0&&end<data.length&&start<=end);
    return ignoresRange
      ? new Response(data,{status:200})
      : new Response(data.subarray(start,end+1),{status:206,headers:{'Content-Range':'bytes '+start+'-'+end+'/'+data.length}});
  };
}

for (const ignoresRange of [false,true]) {
  test('Video streaming preserves exact requested bytes when the host '+(ignoresRange?'ignores':'supports')+' Range',async()=>{
    const cases = [
      [null,0,35],['bytes=0-0',0,0],['bytes=5-22',5,22],
      ['bytes=7-',7,35],['bytes=-10',26,35],['bytes=30-999',30,35],['bytes=-999',0,35],
    ];
    for (const [range,start,end] of cases) {
      const response = await videoResponse(request(range),manifest,mediaBase,mediaFetch(ignoresRange));
      assert.equal(response.status,range?206:200);
      assert.equal(response.headers.get('Content-Type'),'video/mp4');
      assert.equal(response.headers.get('Content-Length'),String(end-start+1));
      assert.equal(response.headers.get('Accept-Ranges'),'bytes');
      assert.equal(response.headers.get('Content-Range'),range?'bytes '+start+'-'+end+'/'+original.length:null);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),original.subarray(start,end+1),range||'whole video');
    }
  });
}

test('Invalid or unsatisfiable video ranges return 416 without fetching media',async()=>{
  const forbiddenFetch = ()=>{throw Error('must not fetch invalid ranges');};
  for (const range of ['bytes=36-','bytes=5-4','bytes=','bytes=-0','bytes=0-2,5-7','units=0-1']) {
    const response = await videoResponse(request(range),manifest,mediaBase,forbiddenFetch);
    assert.equal(response.status,416,range);
    assert.equal(response.headers.get('Content-Range'),'bytes */'+original.length);
    assert.equal(response.body,null);
  }
});

test('HEAD reports the selected byte range without fetching media',async()=>{
  const response = await videoResponse(request('bytes=5-22','HEAD'),manifest,mediaBase,()=>{throw Error('must not fetch HEAD');});
  assert.equal(response.status,206);
  assert.equal(response.headers.get('Content-Length'),'18');
  assert.equal(response.headers.get('Content-Range'),'bytes 5-22/'+original.length);
  assert.equal(response.body,null);
});

test('Video manifests reject mismatched lengths and unexpected part paths',()=>{
  assert.equal(videoManifest(manifest),manifest);
  assert.throws(()=>videoManifest({...manifest,byteSize:manifest.byteSize+1}),/manifest/);
  assert.throws(()=>videoManifest({...manifest,parts:[{src:'../other.bin',size:original.length}]}),/manifest/);
  assert.throws(()=>videoManifest({...manifest,parts:[]}),/manifest/);
});

test('A truncated or incorrectly ranged part fails instead of returning corrupt video',async()=>{
  const responses = [
    ()=>new Response(Buffer.from('x'),{status:200}),
    ()=>new Response(chunks[0],{status:206,headers:{'Content-Range':'bytes 1-6/7'}}),
    ()=>new Response(null,{status:404}),
  ];
  for (const fetcher of responses) {
    const response = await videoResponse(request(),manifest,mediaBase,fetcher);
    await assert.rejects(()=>response.arrayBuffer(),/truncated|range|media/);
  }
});
