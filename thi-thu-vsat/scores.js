// The score service only receives encrypted answers, one opaque locator and limited timing metadata.
(function () {
  'use strict';
  const endpoint = 'https://thithu-vsat-diem-0c1fefff.vsat-score-service.workers.dev';
  const responseLimit = 8 * 1024 * 1024, packetLimit = 64 * 1024, pageLimit = 100;
  const validPacket = packet => typeof packet?.sealed === 'string' && packet.sealed.length > 0 &&
    packet.sealed.length <= packetLimit && typeof packet.attempt === 'string' &&
    packet.attempt.length > 0 && packet.attempt.length <= 128;
  async function readJson(response) {
    if (Number(response.headers.get('Content-Length')) > responseLimit) {
      await response.body?.cancel().catch(() => {});
      throw Error('score response too large');
    }
    if (!response.body?.getReader) throw Error('score response unavailable');
    const reader = response.body.getReader(), decoder = new TextDecoder('utf-8', {fatal:true});
    let bytes = 0, text = '';
    try {
      for (;;) {
        const {done, value} = await reader.read();
        if (done) return JSON.parse(text + decoder.decode());
        bytes += value.byteLength;
        if (bytes > responseLimit) throw Error('score response too large');
        text += decoder.decode(value, {stream:true});
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
  }
  async function request(path, payload, auth, signal) {
    const body = JSON.stringify(payload);
    const token = await auth(path, body);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, {once:true});
    try {
      if (signal?.aborted) throw Error();
      const response = await fetch(endpoint + path, {
        method:'POST', cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
        headers: {'Content-Type':'application/json', Authorization:'Bearer ' + token}, body,
        signal: controller.signal, keepalive: path === '/v1/submit',
      });
      if (!response.ok) throw Object.assign(Error('score service'), {status:response.status});
      return await readJson(response);
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  }
  function validateAttempt(ex, data) {
    const {idx, started, finished, auto, answers, received} = data;
    const option = (v,q) => typeof v === 'string' && /^[A-Z]$/.test(v) && v.charCodeAt(0)-65 < q.options.length;
    const duration=ex?.duration * 60000;
    if (!ex || ex.ungraded || typeof idx !== 'string' || !/^exam-[a-z0-9]+-[a-z0-9]{1,16}$/.test(idx) ||
      !Number.isSafeInteger(received) || !Number.isSafeInteger(started) || !Number.isSafeInteger(finished) ||
      started<=0 || finished<started || received<=0 || typeof auto!=='boolean' ||
      (auto ? finished-started!==duration : finished-started>duration+3000) ||
      !Array.isArray(answers) || answers.length>ex.questions.length) return false;
    return answers.every((v,i) => {
      const q = ex.questions[i];
      if (v==null) return true;
      if (q.type==='short') return typeof v==='string' && v.length<=120;
      if (q.type==='choice') return option(v,q);
      return Array.isArray(v) && v.length<=q.items.length && v.every(part => part==null ||
        (q.type==='tf' ? typeof part==='boolean' : option(part,q)));
    });
  }
  function createOwner(account, exams, engine) {
    if (!account.admin || !account.results?.signScoreRequest) return null;
    const {grantList,signScoreRequest,openScore}=account.results;
    let ready='', lastPage=null, enrolling=null, cursor=0, invalid=0;
    const collected=new Map();
    const api=(path,data,signal)=>request('/v1/'+path, data,signScoreRequest,signal);
    async function register(page) {
      if (ready===page.id) return;
      if (enrolling && lastPage?.id===page.id) return enrolling;
      lastPage=page;
      const job=(async()=>{
        let state=await api('state',{});
        if (state.revision<page.revision) state=await api('roster',await grantList(page));
        if (state.snapshot!==page.id || state.revision!==page.revision) throw Error('directory');
        if (lastPage===page) ready=page.id;
      })();
      enrolling=job;
      try { await job; } finally { if (enrolling===job) enrolling=null; }
    }
    async function read(signal) {
      let more=true, pages=0;
      while (more) {
        if (++pages > pageLimit) throw Error('score page limit');
        const part=await api('list',{after:cursor},signal);
        if (!part || typeof part.more !== 'boolean' || !Array.isArray(part.rows) ||
          part.rows.length>100 || (part.more && !part.rows.length)) throw Error();
        for (const row of part.rows) {
          if (signal?.aborted || !Number.isSafeInteger(row?.seq) || row.seq<=cursor) throw Error();
          try {
            const a=await openScore(row);
            const ex=exams.find(ex=>ex.id===a.examId);
            if (!validateAttempt(ex,a)) throw Error();
            const score=engine.score(ex,a.answers);
            // Use the independently recorded receipt time if a learner's clock runs ahead.
            const finished=Math.min(a.finished,a.received);
            collected.set(row.attempt,{studentId:a.studentId,examId:ex.id, title:ex.title, total:ex.questions.length,
              started:finished-(a.finished-a.started),finished,auto:a.auto,received:a.received,seq:row.seq,...score});
          } catch { invalid++; }
          cursor=row.seq;
        }
        more=part.more;
      }
      return {records:Array.from(collected.values()).sort((a,b)=>b.finished-a.finished || b.seq-a.seq),invalid};
    }
    return {register,read};
  }
  // Per-attempt outbox entries stay independent across tabs. Never put the bearer token on disk.
  function createSender({account, prefix, visible, onChange, allowed, getPast, persistHistory}) {
    if (account.admin || !account.results?.prepare) return null;
    const keys=account.results;
    const base=prefix+'pending-score.';
    const pending=new Map(), preparing=new Set(), status=new Map();
    let running=false, delay=5000, timer, closed=false, controller;
    const update=(idx,value)=>{if (!closed) {status.set(idx,value);onChange(idx,value);}};
    const retry=()=>{
      clearTimeout(timer);
      if (!closed && pending.size) {
        timer=setTimeout(flush,delay);
        delay=Math.min(180000,delay*2);
      }
    };
    async function flush() {
      if (closed || running || !pending.size) return;
      if (!visible() || navigator.onLine===false) return retry();
      running=true;
      controller=new AbortController();
      try {
        for (const [idx,packet] of pending) {
          if (closed || !visible() || account.expires<=Date.now()) break;
          update(idx,'sending');
          try {
            const ack=await request('/v1/submit',packet,keys.postToken,controller.signal);
            if (closed) break;
            if (!ack.ok || ack.attempt!==packet.attempt) throw Error();
            pending.delete(idx);
            delay=5000;
            try {localStorage.removeItem(base+idx);} catch {}
            const item=getPast().find(r=>r.idx===idx);
            if (item) {item.delivery='sent'; persistHistory();}
            update(idx,'sent');
          } catch(e) {
            update(idx,e.status===403?'waiting':e.status===409?'conflict':'pending');
            if (!e.status || e.status>=500 || e.status===429 || e.status===403) break;
          }
        }
      } finally {running=false;controller=null;retry();}
    }
    async function enqueue(row) {
      const idx=row.idx;
      if (closed || !row.score || !allowed(row.examId) || preparing.has(idx) || pending.has(idx) || row.delivery!=='pending') return;
      preparing.add(idx);
      try {
        update(idx,'sending');
        const packet=await keys.prepare(row);
        if (closed) return;
        if (!validPacket(packet)) throw Error('score packet too large');
        pending.set(idx,packet);
        try {localStorage.setItem(base+idx, JSON.stringify({tag:keys.tag,packet}));} catch {}
        update(idx,'pending');
        flush();
      } catch {update(idx,'pending');}
      finally {preparing.delete(idx);}
    }
    function resume() {
      if (closed) return;
      try {
        for (const key of Object.keys(localStorage).filter(k=>k.startsWith(base))) {
          const idx=key.slice(base.length);
          if (!/^exam-[a-z0-9]+-[a-z0-9]{1,16}$/.test(idx)) continue;
          try {
            const saved = localStorage.getItem(key);
            if (!saved || saved.length > packetLimit + 512) continue;
            const {tag,packet}=JSON.parse(saved);
            if (tag===keys.tag && validPacket(packet)) {
              pending.set(idx,{attempt:packet.attempt,sealed:packet.sealed});
              update(idx,'pending');
            }
          } catch {}
        }
      } catch {}
      for (const row of getPast()) if (row.delivery==='pending') enqueue(row);
      flush();
    }
    function again(){
      if (closed) return;
      delay=5000;
      for (const row of getPast()) if (row.delivery==='pending') enqueue(row);
      flush();
    }
    window.addEventListener('online',again);
    const onVisibility=()=>{if (!document.hidden) again();};
    document.addEventListener('visibilitychange',onVisibility);
    return { resume, enqueue, again, state:row=>status.get(row.idx)||row.delivery, stop(){
      closed=true;clearTimeout(timer);controller?.abort();
      window.removeEventListener('online',again);
      document.removeEventListener('visibilitychange',onVisibility);
    } };
  }
  const api = Object.freeze({createSender,createOwner,validateAttempt});
  if (typeof window!=='undefined') window.ExamScores=api;
  if (typeof module==='object' && module.exports) module.exports=api;
})();
