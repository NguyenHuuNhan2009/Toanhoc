(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const gate = $('#gate'),
    student = $('#student-form'),
    admin = $('#admin-form');
  const studentName = $('#student-name'),
    studentCode = $('#student-code'),
    ownerFile = $('#owner-file');
  const status = $('#login-message'),
    dlg = $('#dialog');
  const params = new URLSearchParams(location.search);
  const mount = window.startExamApp;
  delete window.startExamApp;
  let busy = false,
    signedIn = false,
    access,
    ownerMode = false,
    version = 0,
    disposeApp,
    disposeAdminSession;
  const sessionKey = 'thithu.login.' + window.ExamVault?.site;
  const clearLogin = () => {
    try {
      sessionStorage.removeItem(sessionKey);
    } catch {
      /* Private mode. */
    }
  };
  function message(value, error = true) {
    status.textContent = value;
    status.classList.toggle('warning', error);
  }
  const glyphs = {
    KeyRound: '<path d="M15 13a6 6 0 1 0-4-4L2 18v4h4v-3h3v-2h2z"/><circle cx="17" cy="7" r="1"/>',
    EyeOff:
      '<path d="M3 3l18 18M10 5a10 10 0 0 1 12 7 14 14 0 0 1-3 4M6 6a13 13 0 0 0-4 6 11 11 0 0 0 15 6M10 10a3 3 0 0 0 4 4"/>',
  };
  function icon(name) {
    return `<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${glyphs[name] || window.icons?.[name] || ''}</svg>`;
  }
  gate.querySelectorAll('[data-symbol]').forEach((node) => (node.innerHTML = icon(node.dataset.symbol)));
  function paintGateTheme() {
    const btn = $('#gate-theme');
    if (!btn) return;
    const dark = window.ThiThuTheme?.current() === 'dark';
    btn.innerHTML = icon(dark ? 'Sun' : 'Moon');
    btn.title = dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';
    btn.setAttribute('aria-label', btn.title);
  }
  paintGateTheme();
  if ($('#gate-theme')) {
    $('#gate-theme').onclick = () => {
      window.ThiThuTheme?.toggle();
      paintGateTheme();
    };
  }
  const requested = (params.get('de') || document.body.dataset.exam)?.toLowerCase();
  const requestedExam = {
    lh01: 'Đề 01 · Lê Hoàng',
    lh02: 'Đề 02 · Lê Hoàng',
    '02': 'Đề 02 · Lê Hoàng',
    '01': 'Đề mẫu',
    '07': 'Đề 07 · PEDA EDU',
    11: 'Đề 11 · Toán tham khảo',
    17: 'Đề 17 · Hàm số',
    18: 'Đề 18',
    19: 'Đề 19',
    31: 'Đề 31 · PEDA EDU',
    sca1: 'Đề 1 · SCA EDU',
    32: 'Đề 32 · Trung tâm Thành Công',
  };
  if (Object.hasOwn(requestedExam, requested) && !params.has('kho')) {
    const count = requested === '31' || requested === 'sca1' ? 24 : 25;
    $('#entry-description').textContent = `${requestedExam[requested]} · ${count} câu hỏi · 90 phút`;
  }
  if (params.get('so') === '1' && !requested) {
    $('#entry-description').textContent =
      'Mở Sổ câu sai để luyện lại các câu chưa đúng hoặc bỏ trống trong những bài đã nộp trên máy này.';
  }
  if (window.ExamLesson && params.get('video') === window.ExamLesson.slug) {
    $('#entry-description').textContent = 'Video bài giảng · ' + window.ExamLesson.title;
    document.title = 'Đăng nhập | ' + window.ExamLesson.title + ' | ThiThử';
  }
  const studentIntro = $('#entry-description').textContent;
  const studentTitle = document.title;
  const fromFile = location.protocol === 'file:';
  const desktop = location.protocol === 'http:' && location.hostname === '127.0.0.1' && document.body.dataset.admin === '1';
  // Keep private-key selection in the trusted local administrator package.
  // Public website visitors can sign in only as students.
  const ownerAllowed = document.body.dataset.admin === '1' && (fromFile || desktop);
  $('#admin-tab').hidden = !ownerAllowed;
  $('.entry-tabs').hidden = !ownerAllowed;
  function describeRole(owner) {
    document.title = owner ? 'Quản trị | ThiThử V-SAT Toán' : studentTitle;
    $('.entry-tag').lastChild.textContent = owner ? ' QUẢN TRỊ VIÊN' : ' PHÒNG THI TRỰC TUYẾN';
    $('.entry-copy h2').innerHTML = owner ? 'Quản lý <em>mã học sinh</em>' : 'Thi thử <em>V-SAT</em> Toán';
    $('#entry-description').textContent = owner
      ? 'Cấp mã cho từng học sinh hoặc cả lớp, quản lý quyền truy cập và xem điểm từng lượt thi.'
      : studentIntro;
    $('.entry-foot').innerHTML = owner
      ? icon('ShieldCheck') + ' Khóa quản trị chỉ được đọc trên máy của bạn.'
      : icon('CloudCheck') + (fromFile ? ' Bài làm được lưu trên trình duyệt của bạn.' : ' Khi nộp đề trong kho, bài làm được mã hóa và gửi riêng cho quản trị viên.');
    $('.key-notice').textContent = fromFile || desktop
      ? 'Giữ riêng tệp khóa. Phiên tự đóng sau 30 phút không thao tác hoặc tối đa 8 giờ.'
      : 'Mở Mo-Quan-Tri.cmd để đồng bộ. Phiên quản trị tự đóng sau 30 phút không thao tác hoặc tối đa 8 giờ.';
  }
  function disable(value) {
    busy = value;
    for (const el of gate.querySelectorAll('button,input'))
      el.disabled = value || (!ownerAllowed && (admin.contains(el) || el.id === 'admin-tab'));
    gate.setAttribute('aria-busy', String(value));
  }
  function switchTo(owner) {
    if (busy) return;
    owner = ownerAllowed && owner;
    version++;
    ownerMode = owner;
    describeRole(owner);
    student.hidden = owner;
    admin.hidden = !owner;
    $('#student-tab').setAttribute('aria-pressed', !owner);
    $('#admin-tab').setAttribute('aria-pressed', owner);
    $('#access-subtitle').textContent = owner
      ? 'Chọn tệp khóa trong thư mục ThiThu-QuanTri ở Downloads.'
      : 'Nhập tên và mã do quản trị viên cấp.';
    studentCode.value = '';
    $('#code-file').value = '';
    ownerFile.value = '';
    $('#owner-filename').textContent = 'Chọn tệp khóa quản trị';
    $('#owner-status').textContent = 'Khoa-admin-ThiThu.json';
    reveal(false);
    message('');
  }
  function reveal(show) {
    studentCode.type = show ? 'text' : 'password';
    const button = $('#show-code');
    button.setAttribute('aria-pressed', show);
    button.setAttribute('aria-label', show ? 'Ẩn mã' : 'Hiện mã');
    button.innerHTML = icon(show ? 'EyeOff' : 'Eye');
  }
  function signOut(expired = false, finishing) {
    if (!signedIn) return;
    signedIn = false;
    disposeAdminSession?.();
    disposeAdminSession = null;
    disposeApp?.();
    disposeApp = null;
    clearLogin();
    if (expired) {
      try {
        sessionStorage.setItem('thithu.expired',
          ['revoked', 'admin-idle', 'admin-absolute'].includes(expired) ? expired : '1');
      } catch {
        /* Private mode. */
      }
    }
    if (dlg.open) dlg.close();
    dlg.replaceChildren();
    window.PdfView?.close();
    document.body.replaceChildren();
    if (finishing) finishing.finally(() => location.reload());
    else location.reload();
  }
  function watchAccess(account) {
    let lastVerified = Date.now(),
      attempted = lastVerified,
      running = false,
      frozen = false;
    let lock, warning;
    function hideWork() {
      if (frozen || !signedIn) return;
      frozen = true;
      document.body.setAttribute('data-locked', '');
      document.querySelectorAll('video').forEach((video) => video.pause());
      if (dlg.open) dlg.close();
      lock = document.createElement('section');
      lock.className = 'session-lock';
      lock.innerHTML =
        '<div class="panel"><h2>Tạm khóa phòng thi</h2><p role="alert">Chưa xác nhận được mã truy cập. Kết nối lại mạng để tiếp tục bài đã lưu. Đồng hồ thi vẫn chạy.</p><button class="primary" type="button">Kiểm tra lại</button><button class="text" type="button">Đăng xuất</button></div>';
      document.body.append(lock);
      lock.querySelector('.primary').onclick = () => check(true);
      lock.querySelector('.text').onclick = () => signOut();
      lock.querySelector('.primary').focus();
    }
    function reset() {
      warning?.remove();
      warning = null;
      if (!frozen) return;
      frozen = false;
      document.body.removeAttribute('data-locked');
      lock.remove();
      lock = null;
    }
    async function check(force = false) {
      if (!signedIn) return;
      const now = Date.now();
      if (now >= account.expires) return signOut(true);
      if (now - lastVerified >= 120000 || now < lastVerified - 30000) hideWork();
      if (running || (!force && now - attempted < 30000)) return;
      attempted = now;
      running = true;
      const retry = lock?.querySelector('.primary');
      if (retry) {
        retry.disabled = true;
        retry.textContent = 'Đang kiểm tra…';
      }
      try {
        await account.recheck();
        if (!signedIn) return;
        lastVerified = Date.now();
        if (lastVerified >= account.expires) return signOut(true);
        reset();
      } catch (err) {
        if (!signedIn) return;
        if (err.code === 'REVOKED') return signOut('revoked');
        if (Date.now() - lastVerified >= 120000) hideWork();
        if (!warning && !frozen) {
          warning = document.createElement('div');
          warning.className = 'session-warning';
          warning.setAttribute('role', 'status');
          warning.textContent = 'Đang kết nối lại để kiểm tra mã. Bài làm vẫn được lưu trên máy.';
          document.body.append(warning);
        }
      } finally {
        running = false;
        if (retry) {
          retry.disabled = false;
          retry.textContent = 'Kiểm tra lại';
        }
      }
    }
    const focus = () => {
      if (!document.hidden && Date.now() - attempted >= 3000) check(true);
    };
    document.addEventListener('visibilitychange', focus);
    window.addEventListener('focus', focus);
    window.addEventListener('online', () => check(true));
    window.addEventListener('storage', (e) => {
      if (e.key === 'thithu.directory.' + window.ExamVault.site) check(true);
    });
    setInterval(() => check(), 1000);
    check();
  }
  async function enter(auth, ticket) {
    if (auth.account.admin && typeof window.watchExamAdminSession !== 'function')
      throw Error('Chưa mở được bảo vệ phiên quản trị. Hãy tải lại trang hoặc cập nhật bộ quản trị.');
    clearLogin();
    if (!auth.account.admin && ticket) {
      try {
        sessionStorage.setItem(sessionKey, JSON.stringify({ name: auth.account.name, ticket }));
      } catch {
        /* Login still works when session storage isn't available. */
      }
    }
    if (dlg.open) dlg.close();
    dlg.replaceChildren();
    disposeApp = await mount(auth.account, auth.papers, signOut);
    signedIn = true;
    studentCode.value = '';
    studentName.value = '';
    ownerFile.value = '';
    gate.remove();
    $('.site').hidden = false;
    $('#main').hidden = false;
    if ($('#site-credit')) $('#site-credit').hidden = false;
    window.scrollTo(0, 0);
    if (auth.account.admin) disposeAdminSession = window.watchExamAdminSession(signOut);
    if (auth.account.expires) watchAccess(auth.account);
    window.addEventListener('pagehide', (e) => {
      if (e.persisted) {
        document.body.hidden = true;
        dlg.replaceChildren();
      }
    });
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) location.reload();
    });
  }
  async function submit(e, restored = null) {
    e?.preventDefault();
    if (!access || busy || signedIn) return;
    if (ownerMode && !ownerAllowed) return;
    const name = restored?.name ?? studentName.value;
    const ticket = restored?.ticket ?? studentCode.value.trim();
    const remember = !!restored || $('#remember-tab').checked;
    const file = ownerFile.files[0];
    if (!ownerMode && (!name.trim() || !ticket)) {
      message(!name.trim() ? 'Hãy nhập tên học sinh.' : 'Hãy nhập mã hoặc chọn tệp mã được cấp.');
      (!name.trim() ? studentName : studentCode).focus();
      return;
    }
    if (ownerMode && (!file || file.size > 4096)) {
      message('Hãy chọn đúng tệp khóa quản trị JSON.');
      ownerFile.focus();
      return;
    }
    disable(true);
    message('Đang kiểm tra quyền truy cập…', false);
    try {
      const auth = ownerMode ? await access.owner(await file.text()) : await access.student(name, ticket);
      await enter(auth, !ownerMode && remember ? ticket : null);
    } catch (err) {
      clearLogin();
      disable(false);
      const readable =
        /^(Nhập tên|Tên hoặc|Hãy nhập mã|Mã đã hết|Mã đã bị|Tệp khóa|Chưa mở được|Chưa kiểm tra được)/.test(
          err.message,
        );
      message(readable ? err.message : 'Không thể mở phòng thi. Hãy tải lại trang và thử lại.');
      if (ownerMode) ownerFile.focus();
      else if (!restored) studentCode.focus();
    }
  }
  student.addEventListener('submit', (e) => submit(e));
  admin.addEventListener('submit', (e) => submit(e));
  $('#student-tab').onclick = () => {
    if (ownerMode) switchTo(false);
  };
  $('#admin-tab').onclick = () => {
    if (!ownerMode) switchTo(true);
  };
  $('#show-code').onclick = () => reveal(studentCode.type === 'password');
  studentCode.addEventListener('input', () => {
    version++;
    message('');
  });
  studentName.addEventListener('input', () => message(''));
  ownerFile.onchange = () => {
    const file = ownerFile.files[0];
    if (!file) {
      $('#owner-filename').textContent = 'Chọn tệp khóa quản trị';
      $('#owner-status').textContent = 'Khoa-admin-ThiThu.json';
      message('');
      return;
    }
    $('#owner-filename').textContent = file.name;
    $('#owner-status').textContent = 'Chọn lại tệp khác';
    message('');
  };
  $('#code-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const check = ++version;
    e.target.value = '';
    try {
      if (!file.size || file.size > 2600) throw Error();
      const ticket = (await file.text()).replace(/\s+/g, '');
      if (check !== version || busy || signedIn) return;
      if (!access.clean(ticket)) throw Error();
      studentCode.value = access.clean(ticket);
      reveal(false);
      message('Đã đọc tệp mã. Hãy kiểm tra tên và đăng nhập.', false);
    } catch {
      if (check !== version) return;
      studentCode.value = '';
      message('Chọn tệp .txt chứa mã học sinh do quản trị viên cấp.');
    }
  };
  $('#access-help').onclick = () => {
    dlg.className = 'access-dialog';
    dlg.innerHTML = `<header class="dialog-heading"><h2 id="d-title">Hướng dẫn đăng nhập</h2><button type="button" class="close" aria-label="Đóng">${icon('X')}</button></header>
      <div class="dialog-body"><h3>Học sinh</h3><p>Nhập tên đúng như lúc cấp mã, bao gồm dấu tiếng Việt. Mã mới có 12 ký tự. Có thể nhập chữ thường và bỏ dấu gạch ngang. Bạn cũng có thể chọn tệp .txt hoặc dán mã dài cũ còn hạn. Cần có mạng để kiểm tra mã.</p>
      <h3>Quản trị viên</h3><p>Trong thẻ Quản trị viên, chọn tệp khóa JSON riêng. Vào Cấp mã để tạo, cấp lại hoặc hủy mã. Chọn Cấp mã theo danh sách để tạo cho cả lớp. Mở tệp Mo-Quan-Tri.cmd trên máy đã thiết lập để tự đồng bộ với GitHub. Chỉ gửi mã cho học sinh khi trang báo đã đồng bộ. Chọn Điểm học sinh trong mục Cấp mã để xem các lượt thi.</p>
      <h3>Điểm thi</h3><p>Khi nộp đề có sẵn trên web, kể cả lúc hết giờ, phiếu trả lời được mã hóa và gửi riêng cho quản trị viên để chấm điểm. Bài luyện từng câu và đề bạn tự tải lên chỉ lưu trên máy. Nếu chưa gửi được, đăng nhập lại trên cùng trình duyệt khi có mạng.</p>
      <h3>Khi dùng máy chung</h3><p>Không chọn giữ đăng nhập. Khi làm xong, mở biểu tượng tài khoản và chọn Đăng xuất. Thời gian thi vẫn chạy sau khi rời trang.</p></div>`;
    dlg.querySelector('button').onclick = () => dlg.close();
    dlg.showModal();
  };
  (async function boot() {
    switchTo(params.get('quantri') === '1' || document.body.dataset.admin === '1');
    if (
      !window.crypto?.subtle ||
      !window.crypto.randomUUID ||
      !window.createExamSync ||
      !window.createExamAccess ||
      !window.watchExamAdminSession ||
      !window.ExamVault ||
      !['SAMPLE_EXAM', 'EXAM_FIGURES', 'VSAT_01', 'VSAT_02', 'VSAT_07', 'VSAT_11', 'VSAT_17', 'VSAT_18', 'VSAT_19', 'VSAT_31', 'VSAT_32'].every((key) => window.ExamVault.parts?.[key]) ||
      typeof ExamJOSE === 'undefined' ||
      !mount
    ) {
      message(
        'Cần trình duyệt hỗ trợ bảo mật và đủ tệp đề. Hãy tải lại trang HTTPS hoặc mở bản ngoại tuyến mới.',
      );
      return;
    }
    access = window.createExamAccess(ExamJOSE, window.ExamVault, window.createExamSync());
    gate.removeAttribute('inert');
    disable(false);
    let previous;
    try {
      const reason = sessionStorage.getItem('thithu.expired');
      if (reason) {
        if (reason === 'admin-idle' || reason === 'admin-absolute') switchTo(true);
        message(
          reason === 'admin-idle'
            ? 'Phiên quản trị đã kết thúc sau 30 phút không thao tác. Hãy chọn lại tệp khóa để đăng nhập.'
            : reason === 'admin-absolute'
              ? 'Phiên quản trị đã đủ 8 giờ. Hãy chọn lại tệp khóa để đăng nhập.'
              : reason === 'revoked'
                ? 'Mã đã bị hủy hoặc được cấp lại. Hãy liên hệ quản trị viên để lấy mã mới.'
                : 'Mã đã hết hạn. Hãy nhờ quản trị viên cấp lại mã.',
        );
        sessionStorage.removeItem('thithu.expired');
      }
      previous = JSON.parse(sessionStorage.getItem(sessionKey));
    } catch {
      /* No stored sign-in. */
    }
    if (ownerMode) clearLogin();
    if (!ownerAllowed && params.get('quantri') === '1')
      message('Trang này chỉ dành cho học sinh. Mở Mo-Quan-Tri.cmd từ bộ quản trị riêng trên máy của bạn.', false);
    if (!ownerMode && typeof previous?.name === 'string' && typeof previous.ticket === 'string')
      await submit(null, previous);
  })();
})();
