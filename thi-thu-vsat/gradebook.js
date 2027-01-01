'use strict';
// Only an owner session has the signing and decryption functions required here.
window.createGradebook = ({account, service, exams, btn, icon, esc, scoreText, timeOf, formatTime}) => {
  if (!account.admin || !account.results?.openScore || !service) return null;
  const $=s=>document.querySelector(s);
  const key=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d').trim();
  let page=null, rows=[], invalid=0, ready=false, lastRead=0, busy=false, timer, controller, version=0;
  let group='', exam='', order='recent', query='', limit=40;
  const paperTitle=ex=>ex.id==='toan-01'?'Đề mẫu':ex.title.replace(/^.*?–\s*/,'');
  const papers=new Map(exams.map(ex=>[ex.id,paperTitle(ex)]));
  const connected=()=>!!$('#gradebook');
  function directory(current){
    if (page && page.revision>current.revision) return;
    page=current;
    const tag=current.id;
    const mark=text=>{const el=$('#grade-sync');if (el && tag===page?.id) el.textContent=text;};
    if (!available()) {mark('Mở bằng CMD hoặc trang trực tuyến để nhận điểm.');return;}
    mark('Đang kết nối bảng điểm…');
    service.register(current).then(()=>mark('Đã kết nối bảng điểm.')).catch(()=>mark('Chưa kết nối được bảng điểm. Bấm Điểm học sinh để thử lại.'));
  }
  function available(){return typeof fetch==='function' && ['https://nguyenhuunhan2009.github.io','http://127.0.0.1:49842'].includes(location.origin);}
  function stop(){
    version++; clearTimeout(timer); controller?.abort(); controller=null; busy=false;
  }
  function filters(){
    const names=new Map();
    for(const r of page?.entries||[]) if (r.group) names.set(key(r.group),r.group);
    if(group && group!=='~' && !names.has(group)) group='';
    $('#grades-class').innerHTML='<option value="">Tất cả lớp</option><option value="~">Chưa xếp lớp</option>'+[...names].sort((a,b)=>a[1].localeCompare(b[1],'vi',{numeric:true})).map(([value,name])=>`<option value="${esc(value)}">${esc(name)}</option>`).join('');
    $('#grades-class').value=group;
    $('#grades-exam').value=exam;
    $('#grades-sort').value=order;
  }
  function show() {
    if (!connected()) return;
    const byId=new Map((page?.entries||[]).map(r=>[r.id,r]));
    const count=new Map();
    for (const row of byId.values()) count.set(key(row.name),(count.get(key(row.name))||0)+1);
    const selected=rows.flatMap(r=>{
      const p=byId.get(r.studentId);
      const name=p ? p.name+(count.get(key(p.name))>1?' · '+p.id.slice(0,5):'') : 'Học sinh · '+r.studentId.slice(0,5);
      const room=p?.group||'';
      if ((exam && exam!==r.examId) || (group && group!==(key(room)||'~')) || (query && !key(name+' '+room).includes(key(query)))) return [];
      return [{...r,name,room}];
    });
    if (order==='high') selected.sort((a,b)=>b.points-a.points||b.finished-a.finished);
    if (order==='low') selected.sort((a,b)=>a.points-b.points||b.finished-a.finished);
    if (order==='name') selected.sort((a,b)=>a.name.localeCompare(b.name,'vi')||b.finished-a.finished);
    const n=selected.length, average=n?scoreText(selected.reduce((s,r)=>s+r.points,0)/n):'—';
    const best=n?scoreText(selected.reduce((s,r)=>Math.max(s,r.points),0)):'—';
    const people=new Set(selected.map(r=>r.studentId)).size;
    $('#grade-stats').innerHTML=[['GraduationCap','Học sinh đã nộp',people],['ClipboardCheck','Lượt nộp',n],['ChartNoAxesCombined','Điểm trung bình',average],['Trophy','Điểm cao nhất',best]]
      .map(([symbol,label,value],i)=>`<div><span>${icon(symbol,20)}</span><div>${label}<strong>${ready?value:'—'}${i>1 && n?'<small> / 150</small>':''}</strong></div></div>`).join('');
    const result=$('#grade-rows');
    if (!ready && busy) result.innerHTML='<div class="grade-empty" role="status">Đang tải bài nộp…</div>';
    else if (!ready) result.innerHTML='<div class="grade-empty">Chưa mở được bảng điểm. Kiểm tra kết nối rồi bấm Làm mới.</div>';
    else if (!n) result.innerHTML=rows.length ? `<div class="grade-empty">Không tìm thấy lượt nộp phù hợp. ${btn('grade-clear','Xóa bộ lọc','text')}</div>` : `<div class="grade-empty">${icon('ClipboardList',36)}<h2>Chưa có bài nộp</h2><p>Khi học sinh nộp một đề trong kho, điểm sẽ hiện ở đây.</p></div>`;
    else result.innerHTML=`<table class="grade-table"><thead><tr><th>Học sinh</th><th>Đề thi</th><th>Thời gian nộp</th><th>Điểm</th><th>Đúng</th><th>Chưa đúng hết</th><th>Bỏ trống</th></tr></thead><tbody>${selected.slice(0,limit).map(r=>`<tr><td><b>${esc(r.name)}</b><small>${esc(r.room||'Chưa xếp lớp')}</small></td><td>${esc(papers.get(r.examId))}</td><td>${esc(timeOf(r.finished))}<small>${formatTime(Math.floor((r.finished-r.started)/1000))}${r.auto?' · Tự nộp':''}</small></td><td><b>${scoreText(r.points)}</b><span> / 150</span></td><td data-label="Đúng">${r.correct}</td><td data-label="Chưa đúng hết">${r.wrong}</td><td data-label="Bỏ trống">${r.empty}</td></tr>`).join('')}</tbody></table>${n>limit?`<div class="grade-more">${btn('grade-more','Xem thêm '+Math.min(40,n-limit)+' lượt','outline')}</div>`:''}`;
    $('#grade-clear').hidden=!(group||exam||query||order!=='recent');
    $('#grade-note').textContent=invalid?('Đã bỏ qua '+invalid+' bài không xác minh được. '):'';
  }
  async function refresh(manual=false) {
    if (busy || !connected()) return;
    clearTimeout(timer);
    const v=++version;
    const here=()=>v===version && connected();
    const state=$('#grade-status'), reload=$('#grade-reload');
    busy=true; reload.disabled=true; controller=new AbortController();
    state.classList.remove('issue'); state.textContent='Đang cập nhật…';
    if (!ready) show();
    try {
      if (!available()) {state.textContent='Hãy mở Mo-Quan-Tri.cmd hoặc trang quản trị trực tuyến để xem điểm.';return;}
      let issue='';
      if (!page || manual || Date.now()-lastRead>300000) {
        try {
          const directory=await account.directory({fresh:true});
          if(!here()) return;
          if(!page || page.revision<=directory.revision) page=directory;
          lastRead=Date.now();
        } catch {issue='Chưa cập nhật được tên và lớp. ';}
      }
      if(!here())return;
      filters();
      if (page) {
        try {await service.register(page);} catch {issue+='Chưa cập nhật quyền gửi điểm cho mã mới. ';}
      }
      if (!here()) return;
      const data=await service.read(controller.signal);
      if (!here()) return;
      rows=data.records;invalid=data.invalid;ready=true;
      state.textContent=issue+'Đã cập nhật lúc '+new Date().toLocaleTimeString('vi-VN')+'.';
      state.classList.toggle('issue',!!issue);
    } catch(e) {
      if (!here()) return;
      state.classList.add('issue');
      state.textContent=e.status===401?'Chưa xác minh được quyền quản trị. Hãy kiểm tra giờ trên máy và đăng nhập lại.':
        'Chưa kết nối được kho điểm.'+(ready?' Đang hiển thị dữ liệu lần trước.':'');
    } finally {
      if (here()) {
        reload.disabled=false;busy=false;show();
        if (available() && !document.hidden) timer=setTimeout(()=>refresh(),30000);
      }
    }
  }
  function render() {
    stop();
    $('#main').innerHTML=`<section class="collection gradebook" id="gradebook">
      <div class="shelf-heading"><div><h1>Điểm học sinh</h1><p>${icon('ShieldCheck',16)} Chỉ quản trị viên xem được bảng điểm này.</p></div>
      <div class="grade-actions">${btn('admin',icon('UserRoundPen',17)+'Cấp mã','outline')}${btn('grade-reload',icon('RotateCcw',16)+'Làm mới','primary','id="grade-reload"')}</div></div>
      <div id="grade-stats" class="grade-stats panel"></div>
      <div class="panel grade-panel">
        <div class="grade-controls"><div class="shelf-search">${icon('Search',17)}<input type="search" id="grades-search" value="${esc(query)}" placeholder="Tìm học sinh…" aria-label="Tìm học sinh trong bảng điểm" maxlength="80" autocomplete="off"></div>
        <select id="grades-class" aria-label="Lọc điểm theo lớp"></select>
        <select id="grades-exam" aria-label="Lọc điểm theo đề"><option value="">Tất cả đề thi</option>${[...papers].map(([id,name])=>`<option value="${esc(id)}">${esc(name)}</option>`).join('')}</select>
        <select id="grades-sort" aria-label="Sắp xếp kết quả"><option value="recent">Mới nhất</option><option value="high">Điểm cao nhất</option><option value="low">Điểm thấp nhất</option><option value="name">Tên A – Z</option></select></div>
        <div class="grade-info"><span role="status" id="grade-status"></span>${btn('grade-clear','Xóa bộ lọc','text','id="grade-clear" hidden')}</div>
        <div id="grade-rows"></div></div>
      <p class="shelf-note"><span id="grade-note"></span>Bảng điểm tự cập nhật mỗi 30 giây. Chỉ tính lượt thi trong kho đề từ khi bật gửi điểm. Mỗi lượt nộp được tính riêng.</p>
      </section>`;
    filters();
    const search=()=>{
      query=$('#grades-search').value;group=$('#grades-class').value;exam=$('#grades-exam').value;order=$('#grades-sort').value;limit=40;show();
    };
    $('#grades-search').oninput=search;
    for (const field of document.querySelectorAll('.grade-controls select')) field.onchange=search;
    show();refresh();
  }
  function action(a){
    if(!connected())return;
    if(a==='grade-reload')refresh(true);
    if(a==='grade-more'){limit+=40;show();}
    if(a==='grade-clear'){
      query=group=exam='';order='recent';limit=40;$('#grades-search').value='';filters();show();
    }
  }
  const onVisibility=()=>{if(document.hidden)clearTimeout(timer);else refresh();};
  const onOnline=()=>refresh(true);
  document.addEventListener('visibilitychange',onVisibility);
  window.addEventListener('online',onOnline);
  return {directory,render,action,stop,dispose(){
    stop();
    document.removeEventListener('visibilitychange',onVisibility);
    window.removeEventListener('online',onOnline);
  }};
};
