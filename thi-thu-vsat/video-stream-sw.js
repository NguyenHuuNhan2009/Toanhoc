/* Streams original videos stored as Git-safe parts. No exam requests are intercepted. */
'use strict';
const VIDEO_PUBLIC_BASE = 'https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/';
const VIDEO_CATALOG_BYTES = 4 * 1024 * 1024;
const VIDEO_CATALOG_ROWS = 2000;
async function readVideoJSON(response, limit = VIDEO_CATALOG_BYTES) {
  if (Number(response.headers.get('Content-Length')) > limit) {
    await response.body?.cancel().catch(() => {});
    throw Error('response-size');
  }
  const reader = response.body?.getReader();
  let text = '', size = 0;
  if (reader) {
    const decoder = new TextDecoder();
    try {
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) throw Error('response-size');
        text += decoder.decode(value, {stream:true});
      }
      text += decoder.decode();
    } finally {
      await reader.cancel().catch(() => {});
    }
  } else {
    text = await response.text();
    if (new TextEncoder().encode(text).byteLength > limit) throw Error('response-size');
  }
  return JSON.parse(text);
}
async function fetchVideoCatalog(url, fetcher = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetcher(url, {cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer', signal:controller.signal});
    if (!response.ok) throw Error('catalog');
    const data = await readVideoJSON(response);
    if (!Array.isArray(data) || data.length > VIDEO_CATALOG_ROWS || data.some(row => !row || typeof row.src !== 'string')) throw Error('catalog');
    return data;
  } finally {
    clearTimeout(timer);
  }
}
function videoManifest(row) {
  if (!row || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(row.id) || !['mp4','webm'].some(ext => row.src === row.id + '.' + ext) ||
      !Number.isSafeInteger(row.byteSize) || row.byteSize < 1 || !Array.isArray(row.parts) || !row.parts.length) throw Error('manifest');
  let total = 0;
  for (let i = 0; i < row.parts.length; i++) {
    const part = row.parts[i];
    if (!part || part.src !== row.id + '-part-' + String(i + 1).padStart(5, '0') + '.bin' ||
        !Number.isSafeInteger(part.size) || part.size < 1 || part.size > 48 * 1024 * 1024) throw Error('manifest');
    total += part.size;
    if (!Number.isSafeInteger(total)) throw Error('manifest');
  }
  if (total !== row.byteSize) throw Error('manifest');
  return row;
}
function videoRange(header, size) {
  if (!header) return {start:0,end:size-1,partial:false};
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  let start, end;
  if (!match[1]) {
    const tail = Number(match[2]);
    if (!Number.isSafeInteger(tail) || tail < 1) return null;
    start = Math.max(0, size - tail); end = size - 1;
  } else {
    start = Number(match[1]); end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) return null;
    end = Math.min(end, size - 1);
  }
  return {start,end,partial:true};
}
function videoSpans(parts, range) {
  let offset = 0; const spans = [];
  for (const part of parts) {
    if (offset > range.end) break;
    if (offset + part.size > range.start) spans.push({part,start:Math.max(0,range.start-offset),end:Math.min(part.size-1,range.end-offset)});
    offset += part.size;
  }
  return spans;
}
function videoBody(spans, mediaBase, fetcher = fetch) {
  const abort = new AbortController();
  let reader = null, spanIndex = 0, skip = 0, remaining = 0;
  return new ReadableStream({
    async pull(controller) {
      try {
        while (true) {
          if (!reader) {
            if (spanIndex >= spans.length) {controller.close();return;}
            const span = spans[spanIndex++];
            const response = await fetcher(new URL(span.part.src, mediaBase).href, {headers:{Range:'bytes='+span.start+'-'+span.end},credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:abort.signal});
            if (![200,206].includes(response.status) || !response.body) throw Error('media');
            if (response.status === 206) {
              const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('Content-Range') || '');
              if (!match || Number(match[1]) !== span.start || Number(match[2]) < span.end || Number(match[3]) !== span.part.size) throw Error('range');
            }
            skip = response.status === 200 ? span.start : 0;
            remaining = span.end - span.start + 1;
            reader = response.body.getReader();
          }
          const next = await reader.read();
          if (next.done) throw Error('truncated');
          let bytes = next.value;
          if (skip) {const count = Math.min(skip, bytes.length);skip -= count;bytes = bytes.subarray(count);}
          if (!bytes.length) continue;
          const count = Math.min(remaining, bytes.length);
          remaining -= count;
          controller.enqueue(bytes.subarray(0,count));
          if (!remaining) {await reader.cancel();reader = null;}
          return;
        }
      } catch (error) {abort.abort();try {await reader?.cancel();} catch {}controller.error(error);}
    },
    async cancel() {abort.abort();try {await reader?.cancel();} catch {}}
  });
}
async function videoResponse(request, row, mediaBase, fetcher = fetch) {
  videoManifest(row);
  const range = videoRange(request.headers.get('Range'),row.byteSize);
  const common = {'Accept-Ranges':'bytes','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Type':row.src.endsWith('.webm')?'video/webm':'video/mp4'};
  if (!range) return new Response(null,{status:416,headers:{...common,'Content-Range':'bytes */'+row.byteSize,'Content-Length':'0'}});
  const headers = {...common,'Content-Length':String(range.end-range.start+1)};
  if (range.partial) headers['Content-Range']='bytes '+range.start+'-'+range.end+'/'+row.byteSize;
  return new Response(request.method === 'HEAD' ? null : videoBody(videoSpans(row.parts,range),mediaBase,fetcher), {status:range.partial?206:200,headers});
}
if (typeof self !== 'undefined' && self.registration) {
  const scope = new URL('./',self.location.href), media = new URL('videos/',scope.hostname === '127.0.0.1' ? VIDEO_PUBLIC_BASE : scope);
  let catalog = [], expires = 0, catalogJob = null;
  self.addEventListener('install',() => self.skipWaiting());
  self.addEventListener('activate',event => event.waitUntil(self.clients.claim()));
  self.addEventListener('fetch',event => {
    const url = new URL(event.request.url), prefix = scope.pathname+'video-stream/';
    if (url.origin !== scope.origin || !url.pathname.startsWith(prefix)) return;
    const filename = url.pathname.slice(prefix.length);
    if (!/^[a-f0-9-]{36}\.(mp4|webm)$/.test(filename)) return;
    event.respondWith((async () => {
      if (!['GET','HEAD'].includes(event.request.method)) return new Response(null,{status:405});
      try {
        if (Date.now() > expires || !catalog.some(row => row.src === filename)) {
          if (!catalogJob) catalogJob = fetchVideoCatalog(new URL('catalog.json',media))
            .then(data => {catalog = data; expires = Date.now()+60000;})
            .finally(() => {catalogJob = null;});
          await catalogJob;
        }
        const row = catalog.find(row => row.src === filename);
        if (!row?.parts) return new Response(null,{status:404});
        return await videoResponse(event.request,row,media);
      } catch {return new Response('Video temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store'}});}
    })());
  });
}
if (typeof module !== 'undefined') module.exports = {videoManifest,videoRange,videoSpans,videoBody,videoResponse,readVideoJSON,fetchVideoCatalog,VIDEO_CATALOG_BYTES,VIDEO_CATALOG_ROWS};
