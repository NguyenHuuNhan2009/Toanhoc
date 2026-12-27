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
    version = 0;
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
  const requested = params.get('de') || document.body.dataset.exam;
  const requestedExam = {
    lh01: 'Đề 01 · Lê Hoàng',
    lh02: 'Đề 02 · Lê Hoàng',
    '02': 'Đề 02 · Lê Hoàng',
    '01': 'Đề mẫu',
    '07': 'Đề 07 · PEDA EDU',
    17: 'Đề 17 · Hàm số',
    18: 'Đề 18',
    19: 'Đề 19',
  };
  if (Object.hasOwn(requestedExam, requested) && !params.has('kho')) {
    $('#entry-description').textContent = requestedExam[requested] + ' · 25 câu hỏi · 90 phút';
  }
  function disable(value) {
    busy = value;
    for (const el of gate.querySelectorAll('button,input')) el.disabled = value;
    gate.setAttribute('aria-busy', String(value));
  }
  function switchTo(owner) {
    if (busy) return;
    version++;
    ownerMode = owner;
    student.hidden = owner;
    admin.hidden = !owner;
    $('#student-tab').setAttribute('aria-pressed', !owner);
    $('#admin-tab').setAttribute('aria-pressed', owner);
    $('#access-subtitle').textContent = owner
      ? 'Dùng tệp khóa riêng để cấp mã cho học sinh.'
      : 'Nhập tên và mã do quản trị viên cấp.';
    studentCode.value = '';
    $('#code-file').value = '';
    ownerFile.value = '';
    $('#owner-filename').textContent = 'Chọn tệp khóa quản trị';
    $('#owner-status').textContent = 'Tệp JSON được lưu trên máy của bạn';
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
  function signOut(expired = false) {
    if (!signedIn) return;
    signedIn = false;
    clearLogin();
    if (expired) {
      try {
        sessionStorage.setItem('thithu.expired', '1');
      } catch {
        /* Private mode. */
      }
    }
    if (dlg.open) dlg.close();
    dlg.replaceChildren();
    window.PdfView?.close();
    document.body.replaceChildren();
    location.reload();
  }
  async function enter(auth, ticket) {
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
    await mount(auth.account, auth.papers, signOut);
    signedIn = true;
    studentCode.value = '';
    studentName.value = '';
    ownerFile.value = '';
    gate.remove();
    $('.site').hidden = false;
    $('#main').hidden = false;
    window.scrollTo(0, 0);
    if (auth.account.expires) {
      const enforce = () => {
        if (Date.now() >= auth.account.expires) signOut(true);
      };
      document.addEventListener('visibilitychange', enforce);
      window.addEventListener('focus', enforce);
      setInterval(enforce, 1000);
      enforce();
    }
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
    const name = restored?.name ?? studentName.value;
    const ticket = restored?.ticket ?? studentCode.value.trim();
    const remember = !!restored || $('#remember-tab').checked;
    const file = ownerFile.files[0];
    if (!ownerMode && (!name.trim() || !ticket)) {
      message(!name.trim() ? 'Hãy nhập tên học sinh.' : 'Hãy dán mã hoặc chọn tệp mã được cấp.');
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
      const readable = /^(Nhập tên|Tên hoặc|Hãy nhập mã|Mã đã hết|Tệp khóa|Chưa mở được)/.test(err.message);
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
    if (!file) return;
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
      if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(ticket) || ticket.length > 2400) throw Error();
      studentCode.value = ticket;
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
      <div class="dialog-body"><h3>Học sinh</h3><p>Nhập tên đúng như lúc cấp mã, bao gồm dấu tiếng Việt. Dán toàn bộ mã hoặc chọn tệp mã .txt, rồi nhấn Đăng nhập. Nếu chưa có mã hoặc mã đã hết hạn, hãy liên hệ người quản trị.</p>
      <h3>Quản trị viên</h3><p>Trong thẻ Quản trị viên, chọn tệp khóa JSON riêng. Vào Cấp mã, nhập tên và thời hạn, rồi gửi riêng mã học sinh hoặc tệp .txt cho người nhận.</p>
      <h3>Khi dùng máy chung</h3><p>Không chọn giữ đăng nhập. Khi làm xong, mở biểu tượng tài khoản và chọn Đăng xuất. Thời gian thi vẫn chạy sau khi rời trang.</p></div>`;
    dlg.querySelector('button').onclick = () => dlg.close();
    dlg.showModal();
  };
  (async function boot() {
    switchTo(params.get('quantri') === '1' || document.body.dataset.admin === '1');
    if (
      !window.crypto?.subtle ||
      !window.crypto.randomUUID ||
      !window.createExamAccess ||
      !window.ExamVault ||
      Object.keys(window.ExamVault.parts).length < 8 ||
      typeof ExamJOSE === 'undefined' ||
      !mount
    ) {
      message(
        'Cần trình duyệt hỗ trợ bảo mật và đủ tệp đề. Hãy tải lại trang HTTPS hoặc mở bản ngoại tuyến mới.',
      );
      return;
    }
    access = window.createExamAccess(ExamJOSE, window.ExamVault);
    disable(false);
    let previous;
    try {
      if (sessionStorage.getItem('thithu.expired')) {
        message('Mã đã hết hạn. Hãy nhờ quản trị viên cấp lại mã.');
        sessionStorage.removeItem('thithu.expired');
      }
      previous = JSON.parse(sessionStorage.getItem(sessionKey));
    } catch {
      /* No stored sign-in. */
    }
    if (ownerMode) clearLogin();
    if (!ownerMode && typeof previous?.name === 'string' && typeof previous.ticket === 'string')
      await submit(null, previous);
  })();
})();
