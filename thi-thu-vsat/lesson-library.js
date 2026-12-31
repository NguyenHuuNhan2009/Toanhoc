/* Public video library and owner-only publishing, shared by both editions. */
(() => {
  'use strict';
  const base = 'https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/';
  const bridge = 'http://127.0.0.1:49843';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const maxBytes = 95 * 1024 * 1024;
  const lengthLabel = seconds => Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
  let pending = null;
  function valid(row) {
    return row && /^[a-f0-9-]{36}$/.test(row.id) && typeof row.title === 'string' && row.title.trim() && row.title.length <= 160 &&
      typeof row.description === 'string' && row.description.length <= 1200 && Number.isFinite(row.duration) && row.duration > 0 &&
      row.duration <= 86400 && ['mp4','webm'].some(ext => row.src === row.id + '.' + ext);
  }
  function mount(options) {
    const { main, icon = () => '', account, authorized = () => true } = options;
    const canUpload = !!(account?.admin && account.signVideo);
    const events = new AbortController();
    let disposed = false, disposePlayer, previewURL, rows = [], selected = '', fileVersion = 0, fileInfo = null;
    main.innerHTML = '<section class="video-library" aria-labelledby="video-library-title"><div class="video-library-top"><div><p class="lesson-eyebrow">HỌC THEO CÁCH CỦA BẠN</p><h2 id="video-library-title">Thư viện bài giảng</h2><p>Chọn bài học và tiếp tục theo nhịp của bạn.</p></div>' +
      (canUpload ? '<button type="button" class="primary" data-video-add>' + icon('CloudUpload',18) + ' Tải video lên</button>' : '') + '</div>' +
      '<p data-video-library-status role="status"></p><div class="video-library-list" aria-label="Chọn bài giảng"></div>' +
      (canUpload ? '<section class="video-upload" hidden aria-labelledby="video-upload-title"><h3 id="video-upload-title">Đăng bài giảng mới</h3><p>Video đã đăng xuất hiện trong thư viện của tất cả học sinh. Tệp MP4 hoặc WebM, tối đa 95 MiB.</p>' +
      '<p class="video-setup">Lần đầu: <a href="' + base + 'tools/ThiThu-Dang-Video.zip" download>Tải ứng dụng đăng video</a>, giải nén và mở <b>Mo-Dang-Video.cmd</b>. Giữ cửa sổ đó mở khi đăng.</p>' +
      '<form class="video-upload-form"><fieldset><label>Tệp video<input name="video" type="file" accept="video/mp4,video/webm,.mp4,.webm" required></label><p data-video-file-info></p>' +
      '<label>Tiêu đề bài giảng<input name="title" type="text" maxlength="160" required placeholder="Ví dụ: Đạo hàm và ứng dụng"></label>' +
      '<label>Mô tả <span>(không bắt buộc)</span><textarea name="description" maxlength="1200" rows="3" placeholder="Nội dung chính của bài học…"></textarea></label>' +
      '<video class="video-upload-preview" controls playsinline preload="metadata" hidden aria-label="Xem trước video sắp đăng"></video>' +
      '<p class="video-public-note">Tiêu đề và video sẽ được đăng công khai qua GitHub Pages.</p>' +
      '<div class="video-upload-actions"><button type="submit" class="primary">Đăng lên web</button><button type="button" class="outline" data-video-cancel>Đóng</button></div></fieldset>' +
      '<progress class="video-upload-progress" max="100" value="0" hidden aria-label="Tiến độ tải video lên"></progress><p data-video-upload-status role="status" aria-live="polite"></p></form></section>' : '') +
      '</section><div class="video-current"></div>';
    const library = main.querySelector('.video-library-list'), libraryStatus = main.querySelector('[data-video-library-status]');
    const player = main.querySelector('.video-current');
    const on = (target, event, handler) => target.addEventListener(event, handler, {signal:events.signal});
    function paintLibrary() {
      const items = [{id:'',title:window.ExamLesson.title,duration:window.ExamLesson.duration}, ...rows];
      library.innerHTML = items.map(row => '<button type="button" data-video-select="' + row.id + '" aria-pressed="' + (row.id === selected) + '"><span class="video-library-play">' + icon('CirclePlay',22) + '</span><span><strong>' + esc(row.title) + '</strong><small>' + lengthLabel(row.duration) + ' · Bài giảng</small></span></button>').join('');
    }
    function select(id) {
      if (!authorized() || disposed) return;
      const lesson = rows.find(row => row.id === id) || null;
      selected = lesson?.id || '';
      disposePlayer?.();
      const available = lesson ? (Array.isArray(lesson.variants) ? lesson.variants.filter(item=>item && [360,480,720].includes(item.height) && item.src===lesson.id+'-'+item.height+'.mp4') : []) : (window.ExamLesson.qualities || []);
      disposePlayer = window.ExamLesson.render({...options, main:player, lesson, source:lesson ? base + 'videos/' + lesson.src : options.source,
        qualities:available.map(item=>({label:item.height+'p',src:base+'videos/'+item.src}))});
      document.title = (lesson?.title || window.ExamLesson.title) + ' | Video bài giảng | ThiThử';
      paintLibrary();
    }
    async function refresh(wanted) {
      libraryStatus.textContent = 'Đang tải danh sách bài giảng…';
      try {
        const response = await fetch(base + 'videos/catalog.json?v=' + Date.now(), {cache:'no-store',signal:events.signal});
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!Array.isArray(data) || data.length > 501 || !data.every(valid)) throw Error();
        if (disposed || !authorized()) return;
        rows = data;
        libraryStatus.textContent = '';
        if (wanted && rows.some(row => row.id === wanted)) select(wanted); else paintLibrary();
        return rows;
      } catch {
        if (!disposed) libraryStatus.textContent = 'Chưa tải được danh sách mới. Bạn vẫn có thể xem bài giảng hiện có.';
        return [];
      }
    }
    on(library, 'click', event => { const button = event.target.closest('[data-video-select]'); if (button) select(button.dataset.videoSelect); });
    select('');
    refresh();
    if (canUpload) {
      const section = main.querySelector('.video-upload'), form = section.querySelector('form');
      const fieldset = form.querySelector('fieldset'), fileInput = form.elements.video, title = form.elements.title, description = form.elements.description;
      const preview = form.querySelector('video'), status = form.querySelector('[data-video-upload-status]'), progress = form.querySelector('progress');
      const setStatus = (message, error = false) => { if (!disposed) {status.textContent = message;status.classList.toggle('video-error', error);} };
      on(main.querySelector('[data-video-add]'), 'click', () => {section.hidden = false;title.focus();});
      on(main.querySelector('[data-video-cancel]'), 'click', () => {section.hidden = true;preview.pause();});
      on(fileInput, 'change', () => {
        fileVersion++; fileInfo = null;
        preview.pause();preview.removeAttribute('src');preview.load();preview.hidden = true;
        if (previewURL) URL.revokeObjectURL(previewURL);
        previewURL = null;
        const file = fileInput.files[0];
        form.querySelector('[data-video-file-info]').textContent = '';
        if (!file) return;
        const ext = file.name.split('.').pop().toLowerCase();
        if (!['mp4','webm'].includes(ext) || !file.size || file.size > maxBytes) {fileInput.value = '';setStatus('Chọn video MP4 hoặc WebM có dung lượng từ 1 byte đến 95 MiB.',true);return;}
        if (!title.value.trim()) title.value = file.name.replace(/.[^.]+$/, '').slice(0,160);
        previewURL = URL.createObjectURL(file);preview.src = previewURL;preview.hidden = false;
        form.querySelector('[data-video-file-info]').textContent = file.name + ' · ' + (file.size/1024/1024).toFixed(1) + ' MiB';
        setStatus('Đang kiểm tra video…');
      });
      on(preview, 'loadedmetadata', () => {
        if (Number.isFinite(preview.duration) && preview.duration > 0 && preview.duration <= 86400) {
          fileInfo = {duration:preview.duration, height:preview.videoHeight, version:fileVersion};setStatus('Video sẵn sàng. Kiểm tra tiêu đề rồi chọn Đăng lên web.');
        } else setStatus('Không đọc được thời lượng video. Hãy dùng video ngắn hơn 24 giờ.',true);
      });
      on(preview, 'error', () => {fileInfo = null;setStatus('Trình duyệt không đọc được video này. Hãy xuất lại thành MP4 (H.264) hoặc WebM.',true);});
      on(window, 'beforeunload', event => {if (pending?.busy) {event.preventDefault();event.returnValue = '';}});
      on(form, 'submit', async event => {
        event.preventDefault();
        if (!authorized() || pending?.busy || !form.reportValidity()) return;
        const file = fileInput.files[0];
        if (!fileInfo || !file || fileInfo.version !== fileVersion) return setStatus('Chờ video sẵn sàng trước khi đăng.',true);
        const metadata = {title:title.value.trim(), description:description.value.trim(), size:file.size, ext:file.name.split('.').pop().toLowerCase(), duration:fileInfo.duration,height:fileInfo.height};
        if (!metadata.title) return setStatus('Vui lòng nhập tiêu đề bài giảng.',true);
        fieldset.disabled = true;preview.pause();progress.hidden = false;progress.removeAttribute('value');
        const operation = {busy:true};
        pending = operation;
        try {
          setStatus('Đang kết nối ứng dụng đăng video…');
          const health = await fetch(bridge + '/health', {signal:AbortSignal.timeout(5000)}).then(r => r.json());
          if (health.service !== 'thithu-video-v1' || health.site !== window.ExamVault?.site) throw Error('connection');
          setStatus('Đang chuẩn bị video…');
          const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
          const hash = [...new Uint8Array(digest)].map(v=>v.toString(16).padStart(2,'0')).join('');
          // Stable across page reloads: retrying the same file and metadata stays idempotent.
          const fingerprint = hash + JSON.stringify(metadata);
          const identity = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprint));
          const hex = [...new Uint8Array(identity)].map(v=>v.toString(16).padStart(2,'0')).join('').slice(0,32);
          const id = [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
          if (!authorized() || disposed) throw Error('cancelled');
          const proof = await account.signVideo({...metadata, id, hash});
          setStatus('Đang tải video lên…');progress.value = 0;
          const result = await new Promise((resolve,reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', bridge + '/videos');xhr.timeout = 60*60*1000;
            xhr.setRequestHeader('Content-Type','application/octet-stream');xhr.setRequestHeader('X-ThiThu-Video',proof);
            xhr.upload.onprogress = e => {if (!disposed && e.lengthComputable) {progress.value = Math.floor(e.loaded/e.total*100); if (e.loaded === e.total) setStatus('Đã tải tệp. Đang tạo các độ phân giải và đăng lên GitHub; bước này có thể mất vài phút. Vui lòng giữ trang mở…');}};
            xhr.onload = () => {let body;try {body=JSON.parse(xhr.responseText);} catch {} if (xhr.status===200 && body?.status==='published') resolve(body);else reject(Error(body?.error || 'publish-failed'));};
            xhr.onerror = xhr.ontimeout = () => reject(Error('uncertain'));
            xhr.send(file);
          });
          operation.busy = false;operation.id = result.id;
          if (disposed) return;
          progress.value = 100;form.reset();fileInfo = null;preview.removeAttribute('src');preview.load();preview.hidden = true;
          form.querySelector('[data-video-file-info]').textContent = '';
          if (previewURL) URL.revokeObjectURL(previewURL);previewURL = null;
          setStatus('Đã lưu video lên GitHub. Trang đang chờ bản web cập nhật; học sinh sẽ thấy bài giảng sau khi xuất bản xong.');
          for (let attempt=0; attempt<20 && !disposed; attempt++) {
            const updated = await refresh(result.id);
            if (updated.some(row=>row.id===result.id)) {setStatus('Đã xuất bản. Học sinh có thể mở thư viện để xem bài giảng mới.');break;}
            await new Promise(resolve=>setTimeout(resolve,15000));
          }
        } catch (error) {
          const message = error.message === 'connection' || error.name === 'TimeoutError' || error.name === 'TypeError'
            ? 'Chưa kết nối được. Mở Mo-Dang-Video.cmd và cho phép trang kết nối với máy này rồi thử lại.'
            : error.message === 'push-failed' || error.message === 'uncertain'
            ? 'Chưa xác nhận được kết quả đăng. Giữ nguyên tệp và tiêu đề rồi thử lại; ứng dụng sẽ kiểm tra để tránh tạo bản trùng.'
            : error.message === 'busy' ? 'Ứng dụng đang đăng video khác. Chờ hoàn tất rồi thử lại.'
            : 'Chưa đăng được video. Kiểm tra ứng dụng đăng video, kết nối mạng và đăng nhập GitHub trên máy rồi thử lại.';
          setStatus(message,true);
        } finally {operation.busy = false;if (!disposed) fieldset.disabled = false;}
      });
      if (pending?.busy) {
        section.hidden = false;fieldset.disabled = true;setStatus('Video đang được gửi ở phiên trước. Giữ trang mở đến khi hoàn tất.');
        const check = setInterval(() => {
          if (!pending?.busy) {clearInterval(check);fieldset.disabled=false;setStatus(pending?.id ? 'Video đã lưu lên GitHub. Đang tải lại thư viện…' : 'Lần đăng trước đã kết thúc. Kiểm tra thư viện trước khi thử lại.');refresh(pending?.id);}
        },1000);
        events.signal.addEventListener('abort',()=>clearInterval(check),{once:true});
      }
    }
    return () => {disposed = true;events.abort();disposePlayer?.();if (previewURL) URL.revokeObjectURL(previewURL);main.querySelector('.video-upload-preview')?.pause();};
  }
  window.ExamLessonLibrary = {mount};
})();
