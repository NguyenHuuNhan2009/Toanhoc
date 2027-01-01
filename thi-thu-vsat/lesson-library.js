/* Public video library and resumable owner-signed publishing. */
(() => {
  'use strict';
  const base='https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/',bridge='http://127.0.0.1:49843';
  const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const stamp=s=>{s=Math.max(0,Math.floor(Number(s)||0));return(s>=3600?Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0'):Math.floor(s/60))+':'+String(s%60).padStart(2,'0');};
  const sizeLabel=n=>n>=1024**3?(n/1024**3).toFixed(2)+' GiB':(n/1024**2).toFixed(1)+' MiB';
  const normalized=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase();
  const digest=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');
  async function readJSON(response,limit=4*1024*1024){
    if(Number(response.headers.get('Content-Length'))>limit){await response.body?.cancel().catch(()=>{});throw Error('response-size');}
    const reader=response.body?.getReader();let text='',size=0;
    if(reader){
      const decoder=new TextDecoder();
      try{for(;;){const {done,value}=await reader.read();if(done)break;if((size+=value.byteLength)>limit)throw Error('response-size');text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}
      finally{await reader.cancel().catch(()=>{});}
    }else{text=await response.text();if(new TextEncoder().encode(text).byteLength>limit)throw Error('response-size');}
    return JSON.parse(text);
  }
  function valid(row) {
    if(!row||!uuid.test(row.id)||typeof row.title!=='string'||!row.title.trim()||row.title.length>160||typeof row.description!=='string'||row.description.length>1200||(row.category!==undefined&&(typeof row.category!=='string'||row.category.length>80))||!Number.isFinite(row.duration)||row.duration<=0||row.duration>86400||!['mp4','webm'].some(ext=>row.src===row.id+'.'+ext))return false;
    if(row.parts){
      if(!Array.isArray(row.parts)||!row.parts.length||!Number.isSafeInteger(row.byteSize))return false;
      let total=0;
      for(let i=0;i<row.parts.length;i++){const p=row.parts[i];if(!p||p.src!==row.id+'-part-'+String(i+1).padStart(5,'0')+'.bin'||!Number.isSafeInteger(p.size)||p.size<1||p.size>48*1024*1024)return false;total+=p.size;}
      if(!Number.isSafeInteger(total)||total!==row.byteSize)return false;
    }
    return true;
  }
  let workerPromise;
  async function enableStream(){
    if(!('serviceWorker' in navigator)||!['http:','https:'].includes(location.protocol))return false;
    if(!workerPromise)workerPromise=(async()=>{
      const script=new URL('video-stream-sw.js',location.href);script.search='';script.hash='';
      await navigator.serviceWorker.register(script.href,{scope:'./',updateViaCache:'none'});
      if(navigator.serviceWorker.controller)return true;
      return await new Promise(resolve=>{
        const done=()=>{clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',done);resolve(!!navigator.serviceWorker.controller);};
        const timer=setTimeout(done,8000);navigator.serviceWorker.addEventListener('controllerchange',done,{once:true});
      });
    })().catch(()=>false);
    const ready=await workerPromise;if(!ready)workerPromise=null;return ready;
  }
  function mount(options){
    const {main,icon=()=>'',account,authorized=()=>true,read=()=>null,save=()=>{}}=options;
    const canUpload=!!(account?.admin&&account.signVideo),events=new AbortController();
    let disposed=false,disposePlayer,previewURL,rows=[],selected='',category='',query='',selectionVersion=0,fileVersion=0,fileInfo=null,busy=false;
    main.innerHTML='<section class="video-library" aria-labelledby="video-library-title"><div class="video-library-top"><div><p class="lesson-eyebrow">KHÔNG GIAN HỌC TẬP</p><h2 id="video-library-title">Mỗi bài giảng, một bước tiến.</h2><p>Xem thật rõ. Học theo nhịp của bạn. Tiếp tục ngay nơi đã dừng.</p></div>'+(canUpload?'<button type="button" class="primary" data-video-add>'+icon('CloudUpload',18)+' Tải video lên</button>':'')+'</div><div class="video-library-toolbar"><label class="video-library-search">'+icon('Search',18)+'<input type="search" aria-label="Tìm bài giảng" placeholder="Tìm tên bài, chủ đề…"></label><span data-video-count></span></div><div class="video-library-filters" aria-label="Lọc theo chuyên mục"></div><p data-video-library-status role="status"></p><div class="video-library-list" aria-label="Chọn bài giảng"></div>'+
      (canUpload?'<section class="video-upload" hidden aria-labelledby="video-upload-title"><h3 id="video-upload-title">Đăng bài giảng mới</h3><p>Giữ nguyên video gốc để hình ảnh và chữ viết luôn rõ. Tệp được gửi từng phần và có thể tiếp tục khi kết nối gián đoạn.</p><p class="video-setup">Mở <b>Mo-Quan-Tri.cmd</b> trong bộ quản trị riêng đã lưu trên máy. Gói quản trị không được cung cấp trên website công khai. Giữ cửa sổ ứng dụng mở trong lúc đăng.</p><form class="video-upload-form"><fieldset><label class="video-upload-drop">'+icon('FileVideo',28)+'<strong>Chọn video bài giảng</strong><span>MP4 (H.264) hoặc WebM · giữ chất lượng bản gốc</span><input name="video" type="file" accept="video/mp4,video/webm,.mp4,.webm" required></label><p data-video-file-info></p><label>Tiêu đề bài giảng<input name="title" maxlength="160" required placeholder="Ví dụ: Đạo hàm và ứng dụng"></label><label>Chuyên mục<input name="category" list="video-category-options" maxlength="80" required placeholder="Ví dụ: Hàm số và đạo hàm"></label><datalist id="video-category-options"></datalist><label>Mô tả <span>(không bắt buộc)</span><textarea name="description" maxlength="1200" rows="3" placeholder="Nội dung chính và lưu ý của bài học…"></textarea></label><video class="video-upload-preview" controls playsinline preload="metadata" hidden aria-label="Xem trước video sắp đăng"></video><p class="video-public-note">Video, tiêu đề và chuyên mục được đăng công khai. Ứng dụng không đặt trần dung lượng mỗi video; sức chứa và băng thông phụ thuộc vào GitHub.</p><div class="video-upload-actions"><button type="submit" class="primary">Đăng lên web</button><button type="button" class="outline" data-video-cancel>Đóng</button></div></fieldset><progress class="video-upload-progress" max="100" value="0" hidden aria-label="Tiến độ gửi video"></progress><p data-video-upload-status role="status" aria-live="polite"></p></form></section>':'')+'</section><div class="video-current"></div>';
    const library=main.querySelector('.video-library-list'),libraryStatus=main.querySelector('[data-video-library-status]'),filters=main.querySelector('.video-library-filters'),player=main.querySelector('.video-current');
    const on=(target,event,handler)=>target.addEventListener(event,handler,{signal:events.signal});
    const sleep=ms=>new Promise((resolve,reject)=>{
      const timer=setTimeout(done,ms);function done(){events.signal.removeEventListener('abort',cancel);resolve();}function cancel(){clearTimeout(timer);reject(new DOMException('Aborted','AbortError'));}events.signal.addEventListener('abort',cancel,{once:true});
    });
    const all=()=>[{id:'',title:window.ExamLesson.title,duration:window.ExamLesson.duration,category:'Hàm số và đạo hàm',height:1080,description:'Phương pháp và bài tập hàm hợp tham số m'},...rows];
    function paintLibrary(){
      const categories=[...new Set(all().map(row=>row.category||'Bài giảng khác'))];
      filters.innerHTML=['',...categories].map(name=>'<button type="button" data-video-category="'+esc(name)+'" aria-pressed="'+(name===category)+'">'+esc(name||'Tất cả')+'</button>').join('');
      const list=all().filter(row=>(!category||(row.category||'Bài giảng khác')===category)&&(!query||normalized(row.title+' '+row.category+' '+row.description).includes(query)));
      main.querySelector('[data-video-count]').textContent=list.length+' bài giảng';
      library.innerHTML=list.length?list.map(row=>'<button type="button" class="video-library-card" data-video-select="'+row.id+'" aria-pressed="'+(row.id===selected)+'"><span class="video-library-cover"><img src="'+esc(window.ExamLesson.posterFor(row.title,row.category))+'" alt="" loading="lazy"><span class="video-library-play">'+icon('Play',24)+'</span><span class="video-library-duration">'+stamp(row.duration)+'</span></span><span class="video-library-card-body"><span class="video-library-category">'+esc(row.category||'Bài giảng khác')+'</span><strong>'+esc(row.title)+'</strong><small>'+(row.id===selected?'Đang xem':(row.height?esc(row.height)+'p · ':'')+'Xem bài giảng')+'</small></span></button>').join(''):'<p class="video-library-empty">Chưa có bài giảng phù hợp. Thử từ khóa hoặc chuyên mục khác.</p>';
      const datalist=main.querySelector('datalist');if(datalist)datalist.innerHTML=categories.map(name=>'<option value="'+esc(name)+'"></option>').join('');
    }
    async function select(id,scroll=false){
      if(disposed||!authorized())return;
      const version=++selectionVersion,lesson=rows.find(row=>row.id===id)||null;
      selected=lesson?.id||'';disposePlayer?.();disposePlayer=null;player.innerHTML='';paintLibrary();options.onSelect?.(selected||window.ExamLesson.slug);
      document.title=(lesson?.title||window.ExamLesson.title)+' | Video bài giảng | ThiThử';
      const available=lesson?(Array.isArray(lesson.variants)?lesson.variants.filter(item=>item&&[360,480,720,1080].includes(item.height)&&item.src===lesson.id+'-'+item.height+'.mp4'):[]):(window.ExamLesson.qualities||[]);
      let source=lesson?base+'videos/'+lesson.src:options.source,sourceIsOriginal=true,sourceLabel='Bản gốc';
      if(lesson?.parts){
        player.innerHTML='<p role="status">Đang chuẩn bị bản gốc chất lượng cao…</p>';
        if(await enableStream())source=new URL('video-stream/'+lesson.src,location.href).href;
        else if(available.length){const compatible=available.find(item=>item.height===720)||available[available.length-1];source=base+'videos/'+compatible.src;sourceIsOriginal=false;sourceLabel=compatible.height+'p';libraryStatus.textContent='Trình duyệt đang dùng bản tương thích. Mở trang web bằng Chrome hoặc Edge để xem bản gốc của video này.';}
        else{if(disposed||version!==selectionVersion)return;player.innerHTML='<p class="video-setup">Mở bài giảng trên trang web để xem bản gốc: <a href="'+base+'?video='+lesson.id+'" target="_blank" rel="noopener">'+esc(lesson.title)+'</a>. Nếu đang ở trang web, hãy tải lại bằng Chrome hoặc Edge.</p>';return;}
      }
      if(disposed||version!==selectionVersion||!authorized())return;
      disposePlayer=window.ExamLesson.render({...options,main:player,lesson,source,sourceIsOriginal,sourceLabel,qualities:available.map(item=>({label:item.height+'p',height:item.height,src:base+'videos/'+item.src})),onBack:()=>main.querySelector('.video-library').scrollIntoView({behavior:'smooth',block:'start'})});
      if(scroll)player.scrollIntoView({behavior:'smooth',block:'start'});
    }
    async function refresh(wanted){
      const version=selectionVersion;libraryStatus.textContent='Đang cập nhật thư viện…';
      try{
        const response=await fetch(base+'videos/catalog.json?v='+Date.now(),{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.any([events.signal,AbortSignal.timeout(15000)])});if(!response.ok)throw Error('catalog');const data=await readJSON(response);if(!Array.isArray(data)||data.length>2000)throw Error('catalog');
        if(disposed||!authorized())return [];rows=data.filter(valid);libraryStatus.textContent='';if(wanted&&version===selectionVersion&&rows.some(row=>row.id===wanted))await select(wanted);else paintLibrary();return rows;
      }catch{if(!disposed)libraryStatus.textContent='Chưa tải được danh sách mới. Bạn vẫn có thể xem bài giảng hiện có.';return [];}
    }
    on(library,'click',event=>{const button=event.target.closest('[data-video-select]');if(button)select(button.dataset.videoSelect,true);});
    on(filters,'click',event=>{const button=event.target.closest('[data-video-category]');if(button){category=button.dataset.videoCategory;paintLibrary();}});
    on(main.querySelector('input[type=search]'),'input',event=>{query=normalized(event.target.value.trim());paintLibrary();});
    const initial=uuid.test(options.initialId||'')?options.initialId:'';select('');refresh(initial);
    if(canUpload){
      const section=main.querySelector('.video-upload'),form=section.querySelector('form'),fieldset=form.querySelector('fieldset'),fileInput=form.elements.video,title=form.elements.title,description=form.elements.description,categoryInput=form.elements.category;
      const preview=form.querySelector('video'),status=form.querySelector('[data-video-upload-status]'),progress=form.querySelector('progress');
      const setStatus=(message,error=false)=>{if(!disposed){status.textContent=message;status.classList.toggle('video-error',error);}};
      on(main.querySelector('[data-video-add]'),'click',()=>{section.hidden=false;section.scrollIntoView({behavior:'smooth',block:'start'});title.focus();});
      on(main.querySelector('[data-video-cancel]'),'click',()=>{section.hidden=true;preview.pause();});
      on(fileInput,'change',()=>{
        fileVersion++;fileInfo=null;preview.pause();preview.removeAttribute('src');preview.load();preview.hidden=true;if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;
        const file=fileInput.files[0];form.querySelector('[data-video-file-info]').textContent='';if(!file)return;
        if(!['mp4','webm'].includes(file.name.split('.').pop().toLowerCase())||!Number.isSafeInteger(file.size)||file.size<1){fileInput.value='';setStatus('Chọn tệp MP4 hoặc WebM có dữ liệu.',true);return;}
        if(!title.value.trim())title.value=file.name.replace(/\.[^.]+$/,'').slice(0,160);
        previewURL=URL.createObjectURL(file);preview.src=previewURL;preview.hidden=false;form.querySelector('[data-video-file-info]').textContent=file.name+' · '+sizeLabel(file.size);setStatus('Đang kiểm tra video…');
      });
      on(preview,'loadedmetadata',()=>{
        if(Number.isFinite(preview.duration)&&preview.duration>0&&preview.duration<=86400&&preview.videoHeight>0){fileInfo={duration:preview.duration,height:preview.videoHeight,version:fileVersion};setStatus('Sẵn sàng · '+preview.videoWidth+' × '+preview.videoHeight+' · '+stamp(preview.duration)+'. Nhập tiêu đề và chuyên mục để đăng.');}
        else setStatus('Không đọc được video. Hãy dùng MP4 (H.264) hoặc WebM có thời lượng dưới 24 giờ.',true);
      });
      on(preview,'error',()=>{fileInfo=null;setStatus('Trình duyệt chưa đọc được tệp. Hãy xuất video thành MP4 (H.264) hoặc WebM.',true);});
      on(window,'beforeunload',event=>{if(busy){event.preventDefault();event.returnValue='';}});
      async function request(endpoint,method,metadata,body){
        for(let attempt=0;;attempt++){
          if(disposed||!authorized())throw new DOMException('Aborted','AbortError');
          try{
            const proof=await account.signVideo(metadata),response=await fetch(bridge+endpoint,{method,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{'X-ThiThu-Video':proof,...(body?{'Content-Type':'application/octet-stream'}:{})},body,signal:AbortSignal.any([events.signal,AbortSignal.timeout(120000)])});
            const data=await readJSON(response,65536);if(!response.ok){const error=Error(data.error||'upload');error.http=response.status;throw error;}return data;
          }catch(error){if(events.signal.aborted||error.http||attempt>=2)throw error;setStatus('Kết nối gián đoạn. Đang thử tiếp tục…');await sleep(1500*(attempt+1));}
        }
      }
      on(form,'submit',async event=>{
        event.preventDefault();if(!authorized()||busy||!form.reportValidity())return;
        const file=fileInput.files[0];if(!fileInfo||!file||fileInfo.version!==fileVersion)return setStatus('Chờ xem trước video sẵn sàng rồi đăng.',true);
        const metadata={title:title.value.trim(),description:description.value.trim(),category:categoryInput.value.trim(),size:file.size,ext:file.name.split('.').pop().toLowerCase(),duration:fileInfo.duration,height:fileInfo.height,upload:'chunked-v2',hash:'0'.repeat(64)};
        if(!metadata.title||!metadata.category)return setStatus('Nhập tiêu đề và chuyên mục của video.',true);
        busy=true;fieldset.disabled=true;preview.pause();progress.hidden=false;progress.removeAttribute('value');
        try{
          setStatus('Đang kết nối ứng dụng đăng video…');
          const health=await fetch(bridge+'/health',{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.any([events.signal,AbortSignal.timeout(5000)])}).then(r=>{if(!r.ok)throw Error('connection');return readJSON(r,4096);});
          if(health.service!=='thithu-video-v2'||health.site!==window.ExamVault?.site)throw Error('connection');
          const samples=await new Blob([file.slice(0,65536),file.slice(Math.max(65536,file.size-65536))]).arrayBuffer();
          const fingerprint=await digest(new TextEncoder().encode(await digest(samples)+JSON.stringify({...metadata,name:file.name,lastModified:file.lastModified})));
          const known=read('video-upload-'+fingerprint,null),hex=fingerprint.slice(0,32);
          metadata.id=uuid.test(known||'')?known:[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');save('video-upload-'+fingerprint,metadata.id);
          let state=await request('/uploads','POST',metadata);
          const chunkBytes=Math.min(8*1024*1024,Number(state.chunkBytes)||8*1024*1024);
          while(!['published','publishing'].includes(state.status)&&state.offset<file.size){
            const offset=state.offset;if(!Number.isSafeInteger(offset)||offset<0||offset>file.size)throw Error('offset');
            const chunk=file.slice(offset,Math.min(file.size,offset+chunkBytes)),hash=await digest(await chunk.arrayBuffer());
            setStatus('Đang gửi '+sizeLabel(offset)+' / '+sizeLabel(file.size)+' · '+Math.floor(offset/file.size*100)+'%');progress.value=offset/file.size*100;
            try{state=await request('/uploads/'+metadata.id,'PUT',{...metadata,offset,hash},chunk);}
            catch(error){if(!['offset','content','chunk-conflict','conflict','already-complete'].includes(error.message))throw error;state=await request('/uploads/'+metadata.id,'GET',metadata);if(state.offset===offset&&!['published','publishing'].includes(state.status))throw error;}
          }
          if(!['published','publishing'].includes(state.status))state=await request('/uploads/'+metadata.id+'/complete','POST',metadata);
          progress.value=100;setStatus('Đã gửi video. Đang giữ bản gốc, tạo bản phát tương thích và xuất bản; giữ ứng dụng trên máy chạy đến khi hoàn tất.');
          while(state.status!=='published'){if(state.status==='failed')throw Error(state.error||'publish-failed');await sleep(3000);state=await request('/uploads/'+metadata.id,'GET',metadata);}
          busy=false;setStatus('Video đã lưu lên GitHub. Đang chờ thư viện trực tuyến cập nhật…');
          let visible=false;for(let attempt=0;attempt<20&&!disposed;attempt++){const updated=await refresh(metadata.id);if(updated.some(row=>row.id===metadata.id)){visible=true;setStatus('Đã xuất bản bài giảng trong chuyên mục “'+metadata.category+'”.');break;}if(attempt<19)await sleep(15000);}
          if(!visible&&!disposed)setStatus('Video đã lưu trên GitHub. Trang web đang cập nhật; bạn có thể đóng cửa sổ này và tải lại thư viện sau vài phút.');
        }catch(error){
          if(error.name==='AbortError'||disposed)return;
          setStatus(error.message==='connection'||error.name==='TimeoutError'||error.name==='TypeError'?'Chưa kết nối được. Mở Mo-Quan-Tri.cmd trong bộ mới hoặc Mo-Dang-Video.cmd, rồi thử lại.':error.message==='busy'?'Ứng dụng đang xử lý video khác. Chờ hoàn tất rồi thử lại.':'Chưa hoàn tất: '+({'push-failed':'kiểm tra đăng nhập GitHub và kết nối mạng.','disk-space':'ổ đĩa không còn đủ chỗ.','disk-full':'ổ đĩa không còn đủ chỗ.'}[error.message]||'kiểm tra ứng dụng và kết nối mạng.')+' Chọn lại cùng tệp, giữ nguyên thông tin và nhấn Đăng để tiếp tục.',true);
        }finally{busy=false;if(!disposed)fieldset.disabled=false;}
      });
    }
    return()=>{disposed=true;events.abort();disposePlayer?.();main.querySelector('.video-upload-preview')?.pause();if(previewURL)URL.revokeObjectURL(previewURL);};
  }
  window.ExamLessonLibrary={mount,valid,readJSON};
})();
