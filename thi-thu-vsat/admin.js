'use strict';
// Only signed directory snapshots grant access. Local roster imports preserve revocations.
window.createExamAdmin = ({ account, btn, icon, esc, modal, close, notify, timeOf, gradebook, destinations = [] }) => {
  if (!account.admin || typeof account.issue !== 'function') return null;
  const $ = (s) => document.querySelector(s);
  const C = window.ExamClassroom;
  let statusFilter = 'all',
    classFilter = '',
    sort = 'recent',
    destination = '',
    batchJob = null,
    batchDone = [];
  const filters = {
    all: 'Tất cả',
    active: 'Còn hạn',
    soon: 'Sắp hết',
    expired: 'Hết hạn',
    revoked: 'Đã hủy',
    unknown: 'Chưa rõ',
  };
  const storage = 'thithu.owner.codes.' + window.ExamVault.site;
  const terms = [1, 7, 30, 90, 180, 365];
  const sync = account.sync,
    readRoster = account.readRoster;
  let roster = [],
    remote = null,
    unavailable = false,
    storageFailure = false,
    lastValue = null;
  let active = null,
    selection = null,
    query = '',
    busy = false,
    pending = null,
    problem = '';
  const automatic = location.protocol === 'https:' || sync.desktop;
  let transfer = null, lastSaveError = '';
  const localFile = location.protocol === 'file:';
  let verified = new Map();
  const statusOf = (r, now) => C.state(r, !!remote && (!r.index || verified.get(r.id) === r.code), now);
  const shareable = (r) => !!r && ['active', 'soon'].includes(statusOf(r));
  function clearFilters() {
    statusFilter = 'all';
    classFilter = '';
    sort = 'recent';
    query = '';
    if ($('#roster-search')) $('#roster-search').value = '';
    if ($('#roster-sort')) $('#roster-sort').value = sort;
  }
  const merge = (...sets) => {
    const byId = new Map();
    for (const item of sets.flat()) {
      const old = byId.get(item.id);
      if (!old || (item.revoked || item.issued) > (old.revoked || old.issued)) byId.set(item.id, item);
    }
    // Published data wins over any local cache, even a backup from a device with the wrong clock.
    for (const item of remote?.entries || []) byId.set(item.id, item);
    return [...byId.values()].sort((a, b) => (b.revoked || b.issued) - (a.revoked || a.issued));
  };
  // Never resubmit an acknowledged write. Keep the pending change encrypted in this tab
  // so a refresh or a temporary network interruption only resumes verification.
  const pendingKey = 'thithu.owner.pending.' + window.ExamVault.site;
  const recoveryPrefix = pendingKey + '.cmd.';
  const backoff = [1000, 2000, 4000, 8000, 15000, 30000, 60000, 120000];
  let timer, attempts = 0, pendingStorageFailed = false;
  const readOnly = () => pending?.phase === 'sent' || pending?.phase === 'conflict';
  const waiting = () => pending?.phase === 'waiting';
  const watching = () => waiting() || readOnly() || pending?.phase === 'uncertain' || pending?.phase === 'manual';
  async function remember(change) {
    try {
      const sealed = await account.sealPending(change);
      if (pending !== change) return;
      // Only the CMD page retains an encrypted recovery copy across Windows restarts.
      // Each change owns its own slot, so one tab cannot delete a different update.
      if (sync.desktop) {
        try { localStorage.setItem(recoveryPrefix + change.id, sealed); }
        catch { sessionStorage.setItem(pendingKey, sealed); pendingStorageFailed = true; return; }
        try { sessionStorage.setItem(pendingKey, sealed); } catch {}
      } else sessionStorage.setItem(pendingKey, sealed);
      pendingStorageFailed = false;
    } catch {
      pendingStorageFailed = true;
    }
  }
  function forget() {
    clearTimeout(timer);
    attempts = 0;
    if (sync.desktop && pending?.id) {
      try { localStorage.removeItem(recoveryPrefix + pending.id); } catch {}
    }
    pending = null;
    lastSaveError = '';
    pendingStorageFailed = false;
    try {
      sessionStorage.removeItem(pendingKey);
    } catch {
      /* Storage can be disabled. The current tab still works in memory. */
    }
  }
  function scheduleCheck() {
    clearTimeout(timer);
    if (!watching() || busy || !$('#issue-form') || document.visibilityState === 'hidden') return;
    const delay = backoff[Math.min(attempts++, waiting() ? 3 : backoff.length - 1)];
    timer = setTimeout(resumeCheck, delay);
  }
  function resumeCheck() {
    if (watching() && $('#issue-form') && document.visibilityState !== 'hidden') checkPending();
  }
  window.addEventListener('online', resumeCheck);
  window.addEventListener('focus', () => {
    if (waiting()) resumeCheck();
  });
  document.addEventListener('visibilitychange', resumeCheck);
  async function load() {
    try {
      let saved = sessionStorage.getItem(pendingKey);
      if (!saved && sync.desktop) {
        const slot = Object.keys(localStorage).find(k => k.startsWith(recoveryPrefix));
        if (slot) saved = localStorage.getItem(slot);
      }
      if (saved) {
        pending = await account.openPending(saved);
        if (pending.phase === 'sending') pending.phase = 'uncertain';
        // A restored or duplicated tab can check a change but must not send one by itself.
        if (waiting()) pending.phase = 'manual';
      }
    } catch {
      forget();
    }
    try {
      const saved = localStorage.getItem(storage);
      if (!saved) return;
      const items = await readRoster(saved);
      roster = items;
      lastValue = saved;
    } catch {
      unavailable = true;
    }
  }
  async function store(entries, fromBackup = false) {
    async function update() {
      roster = fromBackup ? merge(roster, entries) : merge(entries, roster);
      if (unavailable) return;
      try {
        const prior = localStorage.getItem(storage);
        if (prior !== lastValue && prior) {
          const existing = await readRoster(prior);
          roster = fromBackup ? merge(existing, roster) : merge(entries, existing, roster);
        }
        if (
          lastValue &&
          prior === lastValue &&
          JSON.stringify(await readRoster(prior)) === JSON.stringify(roster)
        )
          return;
        const sealed = await account.sealRoster(roster);
        localStorage.setItem(storage, sealed);
        lastValue = sealed;
        storageFailure = false;
      } catch {
        storageFailure = true;
      }
    }
    if (navigator.locks) {
      try {
        return await navigator.locks.request(storage, update);
      } catch {
        /* Some local files cannot use locks. */
      }
    }
    await update();
  }
  function download(content, name) {
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  async function importRoster(event) {
    const input = event.target,
      file = input.files[0];
    if (!file || busy) return;
    input.value = '';
    input.disabled = true;
    try {
      if (!file.size || file.size > 16 * 1024 * 1024) throw Error();
      const items = await readRoster((await file.text()).trim());
      if (!input.isConnected) return;
      await store(items, true);
      if (!input.isConnected) return;
      clearFilters();
      rows();
      notify(
        unavailable || storageFailure
          ? 'Đã mở danh sách tạm thời. Trình duyệt không lưu được dữ liệu.'
          : 'Đã gộp danh sách. Mã đã hủy không được kích hoạt lại.',
        unavailable || storageFailure,
      );
    } catch {
      if (input.isConnected)
        notify('Không mở được bản sao lưu. Hãy chọn đúng tệp .vsat của kho đề này.', true);
    } finally {
      input.disabled = false;
    }
  }
  const studentLabel = (r) =>
    r.name +
    (roster.some((item) => item.id !== r.id && item.name.toLowerCase() === r.name.toLowerCase())
      ? ' · ' + r.id.slice(0, 5)
      : '');
  function rows() {
    if (!$('#code-list')) return;
    const now = Date.now();
    const groups = new Map();
    const count = new Map();
    for (const r of roster) {
      const k = C.key(r.name);
      count.set(k, (count.get(k) || 0) + 1);
      if (r.group && !groups.has(C.key(r.group))) groups.set(C.key(r.group), r.group);
    }
    if (classFilter && !groups.has(classFilter)) classFilter = '';
    const select = $('#roster-group');
    select.hidden = !groups.size;
    $('#class-names').innerHTML = [...groups.values()]
      .map((value) => `<option value="${esc(value)}"></option>`)
      .join('');
    select.innerHTML =
      '<option value="">Tất cả lớp</option>' +
      [...groups]
        .sort((a, b) => a[1].localeCompare(b[1], 'vi', { numeric: true }))
        .map(([value, title]) => `<option value="${esc(value)}">${esc(title)}</option>`)
        .join('');
    select.value = classFilter;
    const matches = roster.filter(
      (r) =>
        (!classFilter || C.key(r.group) === classFilter) &&
        window.ExamStudy.matches(query, r.name, r.group || '', r.id.slice(0, 5)),
    );
    const counts = { all: matches.length, active: 0, soon: 0, expired: 0, revoked: 0, unknown: 0 };
    for (const r of matches) {
      const key = statusOf(r, now);
      counts[key]++;
      if (key === 'soon') counts.active++;
    }
    $('#roster-filters').innerHTML = Object.entries(filters)
      .filter(([k]) => k !== 'unknown' || counts[k] || statusFilter === k)
      .map(([key, text]) =>
        btn(
          'roster-filter',
          text + ` <span>${counts[key]}</span>`,
          '',
          `aria-pressed="${key === statusFilter}" data-status="${key}"${key === 'soon' ? ' title="Còn tối đa 7 ngày"' : ''}`,
        ),
      )
      .join('');
    const shown = matches.filter((r) => {
      const status = statusOf(r, now);
      return (
        statusFilter === 'all' || status === statusFilter || (statusFilter === 'active' && status === 'soon')
      );
    });
    if (sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }));
    if (sort === 'expiry')
      shown.sort((a, b) => Number(!shareable(a)) - Number(!shareable(b)) || a.expires - b.expires);
    $('#code-total').textContent = shown.length;
    $('#roster-export').disabled = !roster.length;
    $('#code-list').innerHTML =
      shown
        .map((r) => {
          const key = statusOf(r, now);
          const suffix = count.get(C.key(r.name)) > 1 ? ' · ' + r.id.slice(0, 5) : '';
          const attrs = `data-student="${esc(r.id)}"`;
          const label = key === 'soon' ? `Còn ${Math.ceil((r.expires - now) / 86400000)} ngày` : filters[key];
          const valid = key === 'active' || key === 'soon';
          return `<article class="roster-row ${key}"><span class="avatar">${esc([...r.name][0].toUpperCase())}</span>
        <div class="learner-info"><h3>${esc(r.name + suffix)}${r.group ? ` <small>${esc(r.group)}</small>` : ''}</h3><p><span class="roster-badge">${label}</span> ${timeOf(r.revoked || r.expires)}</p></div>
        <div class="row-buttons">${valid ? btn('show-ticket', 'Xem mã', 'text', attrs) : ''}${btn('renew-ticket', 'Cấp lại', 'outline', attrs)}${key !== 'expired' && !r.revoked ? btn('revoke-ticket', 'Hủy mã', 'text revoke', attrs) : ''}</div></article>`;
        })
        .join('') ||
      `<div class="roster-empty"><div class="feature-icon">${icon(roster.length ? 'FileSearch' : 'GraduationCap', 26)}</div><h3>${roster.length ? 'Không có học sinh phù hợp' : busy ? 'Đang tải danh sách…' : 'Chưa có mã nào'}</h3>
      ${roster.length ? btn('roster-reset', 'Xóa bộ lọc', 'text') : '<p>Mã bạn tạo sẽ xuất hiện tại đây.</p>'}</div>`;
    $('#roster-alert').textContent =
      unavailable || storageFailure
        ? 'Không thể lưu danh sách trên trình duyệt này. Hãy tải bản sao lưu trước khi rời trang.'
        : '';
    state();
  }
  function state() {
    if (!$('#sync-state')) return;
    const connected = sync.connected;
    const info = $('#sync-state');
    const checking = watching();
    let title = connected ? 'Tự động đồng bộ' : 'Đồng bộ qua GitHub';
    let detail = connected
      ? 'Tạo, cấp lại và hủy mã sẽ tự lưu lên GitHub.'
      : 'Mở Mo-Quan-Tri.cmd để tự đồng bộ hoặc lưu thủ công trên GitHub.';
    if (sync.desktop) {
      title = connected ? 'Tự động đồng bộ' : 'Chưa kết nối CMD';
      detail = connected
        ? 'CMD đọc và lưu trực tiếp trên GitHub.' + (remote ? ' Đã kiểm tra bản ' + remote.revision + '.' : '')
        : 'Mở Mo-Quan-Tri.cmd và giữ cửa sổ đó mở. Quay lại thẻ này rồi bấm Kết nối máy này.';
    }
    if (localFile) {
      title = 'Đồng bộ thủ công';
      detail = 'Tệp HTML cần lưu thay đổi trên GitHub. Để tự đồng bộ, mở Mo-Quan-Tri.cmd và đăng nhập ở trang vừa mở.';
    }
    if (waiting()) {
      title = 'Đang chờ tiện ích đồng bộ';
      detail = 'Mở Mo-Quan-Tri.cmd rồi quay lại thẻ này. Trang sẽ tự gửi thay đổi khi kết nối được.';
    } else if (pending?.phase === 'sent') {
      title = 'Đã gửi, đang xác nhận…';
      detail = 'GitHub đã nhận thay đổi. Trang sẽ tự kiểm tra danh sách mới, bạn không cần gửi lại.';
    } else if (pending?.phase === 'conflict') {
      title = 'Danh sách đã thay đổi';
      detail = 'Đang tự kiểm tra bản mới từ máy khác. Trang sẽ không ghi đè thay đổi đó.';
    } else if (pending?.phase === 'uncertain') {
      title = 'Đang kiểm tra đồng bộ…';
      detail = 'Chưa nhận được phản hồi từ tiện ích. Trang đang tự kiểm tra kết quả.';
    } else if (busy) {
      title = pending?.phase === 'sending' ? 'Đang gửi lên GitHub…' : 'Đang đồng bộ…';
      detail = pending ? 'Giữ cửa sổ đồng bộ mở trong khi gửi.' : 'Đang kiểm tra danh sách mã học sinh.';
    } else if (pending) {
      title = 'Chờ đồng bộ';
      detail = localFile
        ? 'Chọn Hoàn tất đồng bộ để lưu thay đổi trên GitHub, rồi kiểm tra lại trong thẻ này.'
        : 'Kết nối tiện ích trên máy quản trị hoặc lưu bản cập nhật thủ công.';
    } else if (problem) {
      title = 'Chưa thể đồng bộ';
    }
    if (problem || lastSaveError) detail = problem || lastSaveError;
    if (pendingStorageFailed) detail += ' Hãy giữ thẻ này mở vì trình duyệt không lưu được bản chờ.';
    if (sync.desktop && pending?.phase === 'manual' && !problem && !lastSaveError)
      detail = 'Có một bản chờ đã lưu trên máy. Chọn Hoàn tất đồng bộ để kiểm tra rồi gửi bản này.';
    const actions = [];
    if (checking && pending.phase !== 'manual') actions.push(btn('check-update', waiting() ? 'Kết nối ngay' : 'Kiểm tra ngay', 'text'));
    if (waiting()) {
      actions.push(btn('show-pending', 'Chuyển sang thủ công', 'text'));
      actions.push(btn('discard-update', 'Bỏ bản chờ', 'text'));
    } else if (readOnly()) actions.push(btn('discard-update', 'Dừng chờ', 'text'));
    else if (pending && !busy) actions.push(btn('show-pending', pending.phase === 'uncertain' ? 'Tùy chọn' : 'Hoàn tất đồng bộ', 'text'));
    else if (!pending && !connected && !localFile) actions.push(btn('connect-sync', 'Kết nối máy này', 'text'));
    if (sync.desktop && !pending && !busy) actions.push(btn('receive-update', 'Nhận bản chờ', 'text'));
    actions.push(btn('sync-help', 'Hướng dẫn', 'text'));
    info.className = 'sync-state' + (waiting() || (pending && !checking) || problem ? ' needs-sync' : '');
    info.innerHTML = `<div class="sync-title">${icon(checking ? 'RotateCcw' : pending || problem ? 'CircleAlert' : 'CloudCheck', 17)}<b>${title}</b></div><p>${esc(detail)}</p>
      <div class="sync-actions">${actions.join('')}</div>`;
    for (const el of document.querySelectorAll(
      '#issue-form button,[data-do="batch-open"],[data-do="renew-ticket"],[data-do="revoke-ticket"]',
    ))
      el.disabled = busy || !!pending;
    for (const el of document.querySelectorAll(
      '[data-do="refresh-roster"],#roster-import,[data-do="connect-sync"],[data-do="show-pending"],[data-do="check-update"],[data-do="discard-update"],[data-do="send-update"],[data-do="confirm-discard"]',
    ))
      el.disabled = busy;
    $('#issue-form').setAttribute('aria-busy', String(busy));
    $('#issue-form button').innerHTML = waiting() ? 'Chờ kết nối…' : checking ? 'Đang xác nhận…' : busy ? 'Đang đồng bộ…' : icon('Plus', 18) + 'Tạo mã học sinh';
    for (const el of document.querySelectorAll('[data-do="show-ticket"]'))
      el.disabled = pending?.student === el.dataset.student || !!pending?.expected?.some(r => r.id === el.dataset.student);
  }
  async function latest(fresh = false) {
    const minimum = pending?.revision || 0;
    const current = await account.directory({ minimum, fresh });
    if (current.revision < minimum) return current;
    remote = current;
    gradebook?.directory(current);
    verified = new Map(current.entries.map((r) => [r.id, r.code]));
    problem = '';
    await store([]);
    rows();
    return current;
  }
  async function refresh(silent = false) {
    if (busy) return;
    if (pending) return checkPending();
    busy = true;
    state();
    try {
      if (!localFile && (sync.desktop || (!silent && automatic) || new URLSearchParams(location.search).get('dongbo') === '1')) await sync.connect();
      await latest(true);
      if (!silent) notify('Đã cập nhật danh sách học sinh.');
    } catch {
      problem = sync.readError || 'Chưa tải được danh sách mới nhất. Hãy kiểm tra mạng rồi bấm Làm mới.';
      remote = null;
    } finally {
      busy = false;
      rows();
    }
  }
  function render() {
    selection = null;
    $('#main').innerHTML =
      `<section class="collection admin-view"><div class="shelf-heading"><div><h1>Cấp mã học sinh</h1><p>Quản lý quyền làm đề của từng học sinh.</p></div>${gradebook ? btn('grades', icon('ChartNoAxesCombined', 18) + 'Điểm học sinh', 'primary') : btn('library', icon('LibraryBig', 17) + 'Kho đề thi', 'outline')}</div>
      <div class="admin-layout"><div class="panel issue-card">
        <h2>${icon('UserRoundPen', 21)} Tạo mã truy cập</h2>
        <form id="issue-form" autocomplete="off"><label for="issue-name">Tên học sinh</label><input id="issue-name" maxlength="60" required placeholder="Ví dụ Nguyễn Minh Anh" autocomplete="off">
        <label for="issue-group">Lớp <small>(không bắt buộc)</small></label><input id="issue-group" maxlength="40" placeholder="Ví dụ 12A1" list="class-names" autocomplete="off"><datalist id="class-names"></datalist>
        <label for="issue-days">Thời hạn sử dụng</label><select id="issue-days">${terms.map((d) => `<option value="${d}" ${d === 30 ? 'selected' : ''}>${d} ngày</option>`).join('')}</select>
        <div id="issue-error" role="alert"></div><button type="submit" class="primary wide">${icon('Plus', 18)}Tạo mã học sinh</button></form>
        ${btn('batch-open', icon('ListChecks', 18) + 'Cấp mã theo danh sách', 'outline wide batch-open')}
        <p class="note">Mã gồm 12 ký tự. Chỉ gửi tên và mã cho đúng học sinh. Giữ riêng tệp khóa quản trị.</p>
        <div id="sync-state" role="status"></div><p id="grade-sync" role="status"></p>
      </div><div class="panel roster-card"><div class="roster-header"><h2>Danh sách đã cấp <span id="code-total"></span></h2>
        <div class="shelf-search">${icon('Search', 17)}<input type="search" id="roster-search" aria-label="Tìm học sinh" placeholder="Tìm học sinh…" value="${esc(query)}" maxlength="60" autocomplete="off"></div></div>
        <div id="roster-filters" class="shelf-tabs" role="group" aria-label="Lọc theo trạng thái mã"></div>
        <div class="roster-order"><select id="roster-group" aria-label="Lọc theo lớp" hidden></select><select id="roster-sort" aria-label="Sắp xếp danh sách">
        <option value="recent">Mới nhất</option><option value="expiry">Gần hết hạn</option><option value="name">Tên A – Z</option></select></div>
        <div class="roster-tools">${btn('refresh-roster', icon('RotateCcw', 16) + 'Làm mới', 'text')}${btn('backup-roster', icon('Download', 16) + 'Sao lưu', 'text', 'id="roster-export" title="Tải bản sao lưu đã mã hóa"')}
        <label>${icon('FileUp', 16)}Khôi phục<input type="file" id="roster-import" accept=".vsat" aria-label="Khôi phục danh sách từ bản sao lưu .vsat"></label></div>
        <p id="roster-alert" role="alert"></p><div id="code-list"></div></div></div></section>`;
    rows();
    if (pending) resumeCheck();
    else refresh(true);
    $('#roster-import').onchange = importRoster;
    $('#roster-group').onchange = (e) => {
      classFilter = e.target.value;
      rows();
    };
    $('#roster-sort').value = sort;
    $('#roster-sort').onchange = (e) => {
      sort = e.target.value;
      rows();
    };
    $('#roster-search').oninput = (e) => {
      query = e.target.value;
      rows();
    };
    $('#issue-form').onsubmit = (e) => {
      e.preventDefault();
      if (busy || pending) return;
      const name = $('#issue-name').value.normalize('NFC').trim().replace(/\s+/g, ' ');
      if (!name) {
        $('#issue-error').textContent = 'Nhập tên học sinh trước khi tạo mã.';
        return;
      }
      const days = Number($('#issue-days').value);
      const prior = roster.filter((r) => r.name.toLowerCase() === name.toLowerCase());
      if (prior.length) {
        modal(
          'Tên này đã có trong danh sách',
          `<p class="lead">${esc(name)}</p><p>Chọn Cấp lại ở danh sách để giữ tiến độ cũ. Nếu đây là học sinh khác trùng tên, bạn có thể tạo mã riêng.</p>`,
          btn('find-student', 'Tìm trong danh sách', 'outline') +
            btn('new-student', 'Tạo mã riêng', 'primary'),
        );
      } else generate(name, days);
    };
  }
  function destinationPicker() {
    return `<label class="ticket-destination"><span>Liên kết gửi kèm</span><select id="invite-destination"><option value="">Kho đề thi</option>${destinations.map((p) => `<option value="${esc(p.code)}" ${destination === p.code ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>`;
  }
  function activatePicker() {
    $('#invite-destination').onchange = (e) => {
      destination = e.target.value;
      for (const el of document.querySelectorAll('.invite-copy')) {
        el.classList.remove('copied');
        el.innerHTML = icon('ClipboardList', 16) + 'Sao chép lời mời';
      }
      $('#copy-status')?.replaceChildren();
    };
  }
  async function copyInvitation(button, r) {
    if (!shareable(r) || !$('#invite-destination')) {
      notify('Hãy làm mới để kiểm tra mã trước khi sao chép.', true);
      return;
    }
    const message = C.invitation(
      r,
      destinations.find((p) => p.code === destination),
      timeOf(r.expires),
    );
    const status = $('#copy-status'),
      select = $('#invite-destination'),
      pick = select.value;
    try {
      await navigator.clipboard.writeText(message);
      if (!button.isConnected || select.value !== pick) return;
      button.classList.add('copied');
      button.innerHTML = icon('CheckCheck', 16) + 'Đã sao chép';
      status.textContent = 'Đã sao chép tên, mã, thời hạn và liên kết cho ' + r.name + '.';
    } catch {
      if (!button.isConnected || select.value !== pick) return;
      const field = document.createElement('textarea');
      field.value = message;
      field.readOnly = true;
      field.rows = 5;
      status.replaceChildren('Nhấn Ctrl+C hoặc chọn Sao chép trên điện thoại.', field);
      field.select();
    }
  }
  function openBatch() {
    if (busy || pending) return;
    const days = Number($('#issue-days').value);
    modal(
      'Cấp mã theo danh sách',
      `<div class="batch-form"><p>Dán một cột tên từ Excel hoặc nhập mỗi học sinh một dòng. Mỗi lượt tối đa ${C.maxBatch} mã mới.</p>
      <div class="batch-meta"><label>Lớp <small>(không bắt buộc)</small><input id="batch-group" value="${esc($('#issue-group').value)}" maxlength="40" autocomplete="off" placeholder="Ví dụ 12A1"></label>
      <label>Thời hạn<select id="batch-days">${terms.map((d) => `<option value="${d}" ${d === days ? 'selected' : ''}>${d} ngày</option>`).join('')}</select></label></div>
      <label for="batch-names">Tên học sinh</label>
      <textarea id="batch-names" rows="5" spellcheck="false" placeholder="Nguyễn Minh Anh&#10;Lê Gia Bảo&#10;Trần Hải Yến"></textarea>
      <div id="batch-summary" role="status"></div><div id="batch-preview"></div>
      <p class="note">Tên trùng hoặc đã có trong danh sách sẽ được bỏ qua. Dùng mục Tạo mã truy cập cho hai học sinh khác nhau trùng tên.</p>
      <p id="batch-error" role="alert"></p></div>`,
      btn('close', 'Quay lại', 'outline') + btn('batch-create', 'Tạo mã', 'primary', 'disabled'),
      'batch-dialog',
    );
    $('#batch-names').oninput = previewBatch;
    $('#batch-group').oninput = previewBatch;
    previewBatch();
    $('#batch-names').focus();
  }
  function previewBatch() {
    const input = $('#batch-names');
    if (!input) return;
    if (input.value.length > 20000) {
      $('#batch-error').textContent =
        'Danh sách quá dài. Hãy dán riêng một cột tên, tối đa 60 tên mới mỗi lượt.';
      $('#batch-summary').textContent = 'Chưa thể đọc danh sách';
      $('#batch-preview').replaceChildren();
      $('[data-do="batch-create"]').disabled = true;
      return { names: [] };
    }
    const table = C.preview(input.value, roster);
    const error = $('#batch-error');
    error.textContent = table.tooMany
      ? `Tối đa ${C.maxBatch} tên mới mỗi lượt. Hãy chia danh sách thành nhiều lượt.`
      : '';
    try {
      C.label($('#batch-group').value);
    } catch (err) {
      error.textContent = err.message;
    }
    const submit = $('[data-do="batch-create"]');
    submit.disabled = !table.names.length || !!error.textContent;
    submit.textContent = table.names.length ? 'Tạo ' + table.names.length + ' mã' : 'Tạo mã';
    const reasons = {
      existing: 'Đã có tên',
      duplicate: 'Lặp trong danh sách',
      invalid: 'Cần một tên, tối đa 60 ký tự',
    };
    $('#batch-summary').textContent = table.rows.length
      ? table.names.length + ' tên mới · ' + table.skipped + ' dòng bỏ qua'
      : 'Chưa có tên nào';
    const skipped = table.rows.filter((r) => r.reason);
    $('#batch-preview').innerHTML =
      skipped
        .slice(0, 60)
        .map(
          (r) =>
            `<div><span>Dòng ${r.line} · ${esc(r.name.slice(0, 64))}</span><b>${reasons[r.reason]}</b></div>`,
        )
        .join('') + (skipped.length > 60 ? `<p>Và ${skipped.length - 60} dòng khác.</p>` : '');
    return table;
  }
  async function createBatch() {
    if (busy || pending || !$('#batch-names')) return;
    const table = previewBatch();
    if (!table.names.length || $('[data-do="batch-create"]').disabled) return;
    const group = C.label($('#batch-group').value),
      days = Number($('#batch-days').value);
    const job = (batchJob = { stopped: false });
    const names = table.names,
      source = $('#batch-names'),
      submit = $('[data-do="batch-create"]');
    const fields = [source, submit, $('#batch-group'), $('#batch-days')];
    for (const el of fields) el.disabled = true;
    busy = true;
    state();
    submit.textContent = 'Đang kiểm tra…';
    const stopped = () => job.stopped || !source.isConnected;
    try {
      const current = await latest(true);
      if (stopped()) return;
      if (JSON.stringify(C.preview(source.value, roster).names) !== JSON.stringify(names)) {
        previewBatch();
        $('#batch-error').textContent =
          'Danh sách vừa thay đổi. Kiểm tra lại các tên được cấp mã rồi xác nhận lại.';
        return;
      }
      const entries = [];
      for (let i = 0; i < names.length; i += 3) {
        if (stopped()) return;
        submit.textContent = 'Đang tạo ' + i + '/' + names.length + '…';
        const chunk = await Promise.all(
          names.slice(i, i + 3).map((name) => account.issue(name, days, undefined, group)),
        );
        entries.push(...chunk);
      }
      if (stopped()) return;
      const update = await account.planBatch(current, entries);
      if (stopped()) return;
      if (automatic) await sync.connect();
      if (stopped()) return;
      pending = {
        ...update,
        baseId: current.id,
        kind: 'batch',
        name: names.length + ' học sinh' + (group ? ' · ' + group : ''),
        batch: entries.map(({ id, index }) => ({ id, index })),
      };
    } catch (err) {
      if (!stopped())
        $('#batch-error').textContent =
          sync.readError || (err.code === 'UNAVAILABLE' ? err.message : 'Chưa thể tạo mã. Kiểm tra danh sách và thử lại.');
    } finally {
      batchJob = null;
      busy = false;
      rows();
      if (source.isConnected) {
        for (const field of fields) field.disabled = false;
        submit.textContent = 'Tạo ' + names.length + ' mã';
      }
    }
    if (!pending || stopped()) return;
    close();
    await sendOrWait();
  }
  function showBatch() {
    const entries = batchDone
      .map((entry) => roster.find((r) => r.id === entry.id && r.index === entry.index))
      .filter(shareable);
    if (!entries.length) return;
    modal(
      'Đã cấp ' + entries.length + ' mã',
      `<div class="batch-done">
      <p>Đã đồng bộ. Sao chép từng lời mời và gửi riêng cho đúng học sinh. Liên kết chỉ mở đề, không chứa tên hoặc mã.</p>${destinationPicker()}
      <div id="copy-status" role="status"></div>
      ${entries.map((r) => `<div class="invite-row"><span>${esc(r.name)}</span>${btn('copy-invite', icon('ClipboardList', 16) + 'Sao chép lời mời', 'text invite-copy', `data-student="${esc(r.id)}"`)}</div>`).join('')}
      </div>`,
      btn('close', 'Xong', 'primary'),
      'batch-dialog',
    );
    activatePicker();
  }
  function show(r) {
    if (!shareable(r)) return;
    active = r;
    modal(
      'Mã truy cập của học sinh',
      `<div class="ticket-head"><span class="feature-icon">${icon('GraduationCap', 25)}</span><div><h3>${esc(studentLabel(r))}</h3><p>${r.group ? esc(r.group) + ' · ' : ''}Hết hạn ${timeOf(r.expires)}</p></div></div>
      <label class="field-label" for="ticket-value">Mã học sinh</label>${r.index ? `<input id="ticket-value" class="short-code" spellcheck="false" value="${esc(r.code)}" readonly>` : `<textarea id="ticket-value" rows="4" spellcheck="false" readonly>${esc(r.code)}</textarea>`}
      <div class="ticket-actions">${btn('download-ticket', icon('Download', 17) + 'Tải tệp .txt', 'outline')}${btn('copy-ticket', icon('ClipboardList', 17) + 'Sao chép mã', 'primary')}</div>
      <div class="invite-single">${destinationPicker()}${btn('copy-invite', icon('ClipboardList', 16) + 'Sao chép lời mời', 'text invite-copy', `data-student="${esc(r.id)}"`)}</div>
      <p id="copy-status" role="status"></p><p class="note">${r.index ? 'Đã đồng bộ. Có thể nhập chữ thường và bỏ dấu gạch ngang.' : 'Đây là mã dài cũ. Chọn Cấp lại để đổi sang mã ngắn.'} Gửi riêng mã cùng tên <b>${esc(r.name)}</b>.</p>
      ${unavailable || storageFailure ? '<p class="past-due">Không lưu được trên máy này. Hãy tải tệp mã trước khi đóng.</p>' : ''}`,
      (r.index
        ? btn(
            'edit-group',
            icon('School', 17) + (r.group ? 'Đổi lớp' : 'Thêm lớp'),
            'text',
            `data-student="${esc(r.id)}"`,
          )
        : '') + btn('close', 'Xong', 'outline'),
      'ticket-dialog',
    );
    activatePicker();
  }
  function help() {
    if (sync.desktop) {
      modal('Đồng bộ trực tiếp qua CMD',
        '<div class="sync-guide"><h3>Khi tạo hoặc hủy mã</h3><p>Giữ cửa sổ CMD mở. Trang tự lưu và đọc lại danh sách trên GitHub. Khi mã hiện ra, bạn có thể gửi riêng cho học sinh.</p>' +
        '<h3>Nếu chưa lưu được</h3><p>Mở lại <b>Mo-Quan-Tri.cmd</b> nếu cần. Chọn <b>Hoàn tất đồng bộ</b> rồi <b>Đồng bộ lại</b>. Nếu trang đang xác nhận, hãy bấm <b>Kiểm tra ngay</b>. Không tạo lại mã.</p>' +
        '<h3>Bản chờ ở thẻ web cũ</h3><p>Chọn <b>Sao chép bản đã mã hóa</b> ở thẻ cũ. Quay lại đây, chọn <b>Nhận bản chờ</b> và dán vào ô. Kiểm tra đúng tên và thao tác trước khi đồng bộ.</p></div>',
        btn('close', 'Đã hiểu', 'primary'));
      return;
    }
    modal(
      'Đồng bộ mã học sinh',
      `<div class="sync-guide"><h3>Trên máy quản trị</h3><p>Mở <b>Mo-Quan-Tri.cmd</b> trong thư mục <b>ThiThu-QuanTri</b> ở Downloads. Giữ cửa sổ đồng bộ mở khi quản lý mã. Nếu trình duyệt hỏi, hãy cho phép kết nối với máy này. Nếu thấy <b>Đang chờ tiện ích đồng bộ</b>, mở tiện ích và quay lại đúng thẻ đang chờ để trang tự gửi. Chọn <b>Bỏ bản chờ</b> nếu muốn hủy trước khi gửi. Khi thấy <b>Đã gửi, đang xác nhận…</b>, giữ thẻ mở. Trang tự kiểm tra và hiện kết quả, bạn không cần gửi lại.</p>
      <h3>Trên thiết bị khác</h3><p>Sau khi tạo hoặc hủy mã, sao chép bản cập nhật đã mã hóa vào GitHub theo hướng dẫn trên màn hình. Bạn cần quyền sửa kho Toanhoc. Hãy bấm <b>Kiểm tra đồng bộ</b> trước khi gửi mã.</p>
      <h3>Mã dài đã cấp</h3><p>Mở cùng trình duyệt cũ hoặc chọn Khôi phục từ tệp .vsat. Dùng Cấp lại để chuyển sang mã ngắn. Học sinh cần có mạng để kiểm tra trạng thái mã.</p></div>`,
      btn('close', 'Đã hiểu', 'primary'),
    );
  }
  function receiveUpdate() {
    if (!sync.desktop || pending || busy) return;
    transfer = null;
    modal('Nhận bản chờ từ thẻ cũ',
      '<div class="sync-guide"><p>Ở thẻ cũ, chọn <b>Hoàn tất đồng bộ</b> hoặc <b>Chuyển sang thủ công</b>. Mở phần <b>Đồng bộ thủ công trên GitHub</b> rồi chọn <b>Sao chép bản đã mã hóa</b>.</p>' +
      '<label for="transfer-data" class="field-label">Dán bản đã mã hóa vào đây</label>' +
      '<textarea id="transfer-data" rows="4" maxlength="8388608" spellcheck="false" autocomplete="off" placeholder="Dán bằng Ctrl + V"></textarea>' +
      '<p class="note">Không dán khóa JSON hay mã học sinh. Bạn sẽ xem các thay đổi trước khi gửi.</p>' +
      '<p id="publish-info" role="alert"></p></div>',
      btn('close', 'Đóng', 'outline') + btn('preview-update', 'Kiểm tra bản chờ', 'primary'), 'sync-dialog');
    $('#transfer-data').focus();
  }
  async function previewUpdate() {
    const input = $('#transfer-data');
    if (!sync.desktop || !input || pending || busy) return;
    const content = input.value.trim().replace(/\r\n/g, '\n') + '\n';
    const status = $('#publish-info');
    status.textContent = 'Đang kiểm tra chữ ký và đối chiếu với GitHub…';
    const submit = $('[data-do="preview-update"]');
    submit.disabled = input.disabled = busy = true;
    state();
    try {
      let draft;
      try { draft = await account.previewUpdate(content); }
      catch {
        input.value = '';
        status.textContent = 'Bản chờ không hợp lệ. Hãy dùng nút Sao chép bản đã mã hóa ở thẻ cũ.';
        return;
      }
      if (!input.isConnected) return;
      const base = await latest(true);
      if (!input.isConnected) return;
      if (base.id === draft.id && base.revision === draft.revision) {
        close(); clearFilters(); rows();
        notify('GitHub đã lưu bản này. Bạn có thể xem mã trong danh sách.');
        return;
      }
      if (draft.previous !== base.id || draft.revision !== base.revision + 1) {
        status.textContent = 'Danh sách đã thay đổi. Bản chờ này không thể ghi đè. Hãy kiểm tra danh sách đang có trên GitHub.';
        return;
      }
      const before = new Map(base.entries.map(r => [r.id, r]));
      const after = new Set(draft.entries.map(r => r.id));
      const changes = [];
      for (const row of draft.entries) {
        const prior = before.get(row.id);
        if (prior && prior.index === row.index && prior.revoked === row.revoked && prior.group === row.group) continue;
        const label = row.revoked ? 'Hủy mã' : !prior ? 'Tạo mã' : row.index !== prior.index ? 'Cấp lại' : 'Đổi lớp';
        changes.push({ row, label });
      }
      if (!changes.length || changes.length > 60 || base.entries.some(r => !after.has(r.id))) {
        status.textContent = 'Không tìm thấy thay đổi phù hợp trong bản chờ.';
        return;
      }
      const expected = changes.map(({row: {id, index, revoked, group}}) => ({id, index, revoked, group}));
      const name = changes.length === 1 ? changes[0].row.name : changes.length + ' học sinh';
      const list = changes.map(({row, label}) => '<li><b>' + label + '</b> · ' + esc(row.name) + (row.group ? ' · ' + esc(row.group) : '') + '</li>').join('');
      transfer = { content, id: draft.id, revision: draft.revision, baseId: base.id, kind: 'transfer', expected, name };
      modal('Xác nhận đồng bộ qua CMD',
        '<div class="sync-guide"><p>Đã kiểm tra chữ ký. Bản chờ sẽ cập nhật các mục sau trên GitHub.</p><ol>' + list +
        '</ol><p>Chỉ bấm Đồng bộ nếu đúng thay đổi bạn vừa thực hiện.</p></div>',
        btn('close', 'Đóng', 'outline') + btn('apply-transfer', 'Đồng bộ', 'primary'), 'sync-dialog');
    } catch {
      status.textContent = sync.readError || 'Chưa đối chiếu được với GitHub. Hãy thử lại.';
    } finally {
      submit.disabled = input.disabled = busy = false;
      state();
    }
  }
  async function applyTransfer() {
    if (!sync.desktop || pending || busy || !transfer || !$('#dialog[open] [data-do="apply-transfer"]')) return;
    pending = transfer;
    transfer = null;
    close();
    await sendOrWait();
  }
  function displayPending(text = lastSaveError) {
    if (!pending || readOnly() || busy || !$('#issue-form') || $('#dialog[open]:not(.sync-discard)')) return;
    const verb =
      pending.kind === 'transfer' ? 'Nhận bản chờ' : pending.kind === 'class'
        ? 'Đổi lớp'
        : pending.kind === 'revoke'
          ? 'Hủy mã'
          : pending.kind === 'renew'
            ? 'Cấp lại'
            : 'Tạo mã';
    modal(
      'Hoàn tất đồng bộ',
      `<div class="sync-guide"><p class="lead">${verb} · ${esc(pending.name)}</p>
      <p>Chỉ khi GitHub lưu thay đổi thì quyền truy cập mới được cập nhật.</p>
      <p id="publish-info" role="status">${esc(text)}</p>
      ${sync.connected ? btn('send-update', 'Đồng bộ lại', 'primary wide') : localFile ? '' : btn('connect-sync', 'Kết nối máy quản trị', 'primary wide')}
      <details ${!sync.connected ? 'open' : ''}><summary>Đồng bộ thủ công trên GitHub</summary>
      <ol><li>${btn('copy-registry', 'Sao chép bản đã mã hóa', 'text')}<div id="manual-copy" role="status"></div></li>
      <li><a target="_blank" rel="noopener noreferrer" href="${esc(sync.editor)}">Mở tệp trên GitHub</a>, thay toàn bộ nội dung bằng bản vừa sao chép và bấm <b>Commit changes</b> trên nhánh <b>vsat-codes</b>.</li>
      <li>Quay lại đây để trang tự kiểm tra. Bạn cũng có thể bấm <b>Kiểm tra đồng bộ</b>.</li></ol>
      <p class="note">Chỉ sửa tệp registry.txt. Không tải khóa JSON lên GitHub. Không ghi đè nếu danh sách vừa được cập nhật ở thiết bị khác.</p></details></div>`,
      btn('discard-update', 'Bỏ bản chờ', 'text') + btn('check-update', 'Kiểm tra đồng bộ', 'outline'),
      'sync-dialog',
    );
  }
  function finish(current) {
    const change = pending;
    if (!change || current.revision < change.revision || !$('#issue-form')) return;
    // A later commit can contain our change together with an edit from another teacher.
    // Confirm the actual effect before showing any ticket. Never overwrite a competing write.
    const sameRevision = current.revision === change.revision;
    const byId = new Map(current.entries.map((r) => [r.id, r]));
    const item = byId.get(change.student);
    const completed = (!sameRevision || current.id === change.id) &&
      (change.kind === 'transfer' ? change.expected.every(({ id, index, revoked, group }) => {
        const row = byId.get(id);
        return row && row.index === index && row.revoked === revoked && row.group === group;
      }) : change.kind === 'batch'
        ? change.batch.every(({ id, index }) => byId.get(id)?.index === index)
        : item && (change.kind === 'revoke'
          ? item.revoked
          : item.index === change.index && (change.kind !== 'class' || item.group === change.group)));
    forget();
    problem = '';
    if ($('#dialog[open].sync-dialog') || $('#dialog[open].sync-discard')) close();
    if (!completed) {
      notify('Danh sách đã thay đổi ở thiết bị khác. Hãy kiểm tra lại trước khi thao tác.', true);
      return;
    }
    if (change.kind === 'new' && $('#issue-name').value.trim() === change.name) $('#issue-form').reset();
    clearFilters();
    rows();
    if (change.kind === 'transfer') {
      notify('Đã đồng bộ bản chờ. Chọn Xem mã trong danh sách nếu bạn vừa cấp mã.');
    } else if (change.kind === 'class') {
      notify('Đã cập nhật lớp của ' + item.name + '. Mã và thời hạn vẫn được giữ nguyên.');
    } else if (change.kind === 'revoke') {
      notify('Đã hủy mã của ' + studentLabel(item) + '.');
    } else if ($('#dialog[open]')) {
      notify('Đã đồng bộ. Chọn Xem mã trong danh sách để lấy mã học sinh.');
    } else if (change.kind === 'batch') {
      batchDone = change.batch;
      showBatch();
    } else show(item);
  }
  async function checkPending() {
    const form = $('#issue-form');
    if (busy || !pending || !form) return;
    clearTimeout(timer);
    // Only a new, never-submitted change in the current foreground tab may auto-send.
    const canSend = () => waiting() && form.isConnected && document.visibilityState !== 'hidden' &&
      !$('#dialog[open]') && navigator.onLine !== false;
    if (waiting() && !canSend()) return scheduleCheck();
    let send = false;
    busy = true;
    problem = '';
    state();
    try {
      if (waiting() && !(await sync.connect())) return;
      const current = await latest();
      if (current.revision >= pending.revision) finish(current);
      else if (canSend() && current.id === pending.baseId && current.revision + 1 === pending.revision) send = true;
      else if ($('#publish-info')) $('#publish-info').textContent = lastSaveError || 'Chưa thấy bản mới. Trang sẽ tự kiểm tra lại.';
    } catch {
      problem = sync.readError || 'Chưa đọc được danh sách mới. Trang sẽ tự kiểm tra lại khi có mạng.';
      if ($('#publish-info')) $('#publish-info').textContent = problem;
    } finally {
      busy = false;
      state();
      if (!send) scheduleCheck();
    }
    if (send) return publish();
  }
  async function publish() {
    if (busy || !pending) return;
    if (readOnly()) return checkPending();
    clearTimeout(timer);
    busy = true;
    attempts = 0;
    problem = '';
    close();
    const change = pending;
    change.phase = 'sending';
    lastSaveError = '';
    state();
    await remember(change);
    try {
      await sync.publish(change.content);
      change.phase = 'sent';
      // Only the expected result is needed after GitHub accepts the signed snapshot.
      delete change.content;
    } catch (err) {
      if (err.code === 'CONFLICT') change.phase = 'conflict';
      else if (err.code === 'UNCERTAIN') change.phase = 'uncertain';
      else {
        change.phase = 'manual';
        problem = lastSaveError = err.message;
      }
    }
    await remember(change);
    busy = false;
    state();
    if (change.phase === 'manual') displayPending(problem);
    await checkPending();
  }
  async function sendOrWait() {
    if (sync.connected) return publish();
    pending.phase = automatic ? 'waiting' : 'manual';
    busy = true;
    await remember(pending);
    busy = false;
    state();
    if (waiting()) $('#sync-state')?.scrollIntoView({ block: 'nearest' });
    else displayPending();
    scheduleCheck();
  }
  async function generate(name, days, prior = null, allowSameName = false, editGroup = undefined) {
    const form = $('#issue-form');
    if (!form || busy || pending) return;
    const kind = editGroup !== undefined ? 'class' : days === null ? 'revoke' : prior ? 'renew' : 'new';
    const groupInput =
      editGroup ?? (prior ? ($('#renew-group')?.value ?? prior.group) : $('#issue-group').value);
    close();
    busy = true;
    state();
    $('#issue-error').textContent = '';
    try {
      const current = await latest(true);
      if (!form.isConnected) return;
      if (!prior && !allowSameName && roster.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
        $('#issue-error').textContent =
          'Tên này vừa được thêm. Hãy kiểm tra danh sách rồi chọn Cấp lại hoặc tạo mã riêng.';
        return;
      }
      const group = C.label(groupInput);
      const next =
        kind === 'class'
          ? prior
          : kind === 'revoke'
            ? null
            : await account.issue(name, days, prior?.id, group, prior);
      const update =
        kind === 'class'
          ? await account.changeGroup(current, prior, group)
          : await account.plan(current, prior, next);
      if (!form.isConnected) return;
      if (automatic) await sync.connect();
      if (!form.isConnected) return;
      pending = { ...update, baseId: current.id, kind, name, group, student: prior?.id || next.id, index: next?.index };
    } catch (err) {
      if (form.isConnected)
        $('#issue-error').textContent = sync.readError || (/^(Tên |Hãy chọn|Danh sách |Chưa kiểm tra)/.test(err.message)
          ? err.message
          : 'Chưa thể cập nhật mã. Hãy bấm Làm mới rồi thử lại.');
    } finally {
      busy = false;
      rows();
    }
    if (!pending) return;
    await sendOrWait();
  }
  async function action(a, el) {
    const found = () => roster.find((r) => r.id === el.dataset.student);
    switch (a) {
      case 'receive-update': return receiveUpdate();
      case 'preview-update': return previewUpdate();
      case 'apply-transfer': return applyTransfer();
      case 'batch-open':
        return openBatch();
      case 'batch-create':
        return createBatch();
      case 'copy-invite':
        return copyInvitation(el, found());
      case 'roster-filter':
        if (Object.hasOwn(filters, el.dataset.status)) {
          statusFilter = el.dataset.status;
          rows();
          $('#roster-filters [aria-pressed="true"]')?.focus({ preventScroll: true });
        }
        return;
      case 'roster-reset':
        clearFilters();
        rows();
        return;
      case 'refresh-roster':
        return refresh();
      case 'sync-help':
        return help();
      case 'show-pending':
        if (busy) return;
        if (waiting()) {
          clearTimeout(timer);
          pending.phase = 'manual';
          attempts = 0;
          state();
          scheduleCheck();
        }
        return displayPending();
      case 'check-update':
        return checkPending();
      case 'send-update':
        return publish();
      case 'connect-sync': {
        if (localFile || busy || readOnly()) return;
        close();
        busy = true;
        state();
        const ok = await sync.connect();
        busy = false;
        state();
        if (!ok) return help();
        if (pending) return publish();
        notify('Đã kết nối. Các thay đổi sẽ được tự động đồng bộ.');
        return;
      }
      case 'discard-update':
        if (!pending || busy) return;
        modal(
          readOnly() ? 'Dừng kiểm tra tự động?' : 'Bỏ bản đang chờ?',
          '<p>Thao tác này bỏ bản chờ trên máy này. Nếu GitHub đã lưu thay đổi, quyền truy cập vẫn theo bản đã lưu.</p>',
          btn(readOnly() || waiting() ? 'close' : 'show-pending', 'Quay lại', 'outline') + btn('confirm-discard', readOnly() ? 'Dừng chờ' : 'Bỏ bản chờ', 'danger'),
          'sync-discard',
        );
        return;
      case 'confirm-discard':
        if (!pending || busy) return;
        close();
        forget();
        return refresh(true);
      case 'copy-registry':
        if (!pending || readOnly() || !$('#manual-copy')) return;
        try {
          await navigator.clipboard.writeText(pending.content);
          if ($('#manual-copy')) $('#manual-copy').textContent = 'Đã sao chép.';
        } catch {
          const field = document.createElement('textarea');
          field.readOnly = true;
          field.value = pending.content;
          $('#manual-copy').replaceChildren('Nhấn Ctrl+C để sao chép.', field);
          field.select();
        }
        return;
      case 'revoke-ticket': {
        selection = found();
        if (!selection || selection.revoked || busy || pending) return;
        modal(
          'Hủy mã học sinh?',
          `<p class="lead">${esc(studentLabel(selection))}</p><p>Học sinh sẽ không thể dùng mã này để đăng nhập sau khi đồng bộ. Phiên đang mở sẽ bị khóa ở lần kiểm tra tiếp theo. Bài đã lưu vẫn được giữ để dùng khi cấp lại mã.</p>`,
          btn('close', 'Quay lại', 'outline') + btn('confirm-revoke', 'Hủy mã', 'danger'),
        );
        return;
      }
      case 'confirm-revoke':
        if (selection && $('[data-do="confirm-revoke"]')) return generate(selection.name, null, selection);
        return;
      case 'backup-roster': {
        if (!roster.length || !$('#roster-export')) return;
        try {
          const sealed = await account.sealRoster(roster);
          if (!$('#roster-export')) return;
          download(sealed, 'Danh-sach-hoc-sinh-' + new Date().toISOString().slice(0, 10) + '.vsat');
          notify('Giữ tệp .vsat ở nơi riêng tư. Dùng cùng khóa quản trị để khôi phục.');
        } catch {
          notify('Chưa tạo được bản sao lưu. Hãy thử lại.', true);
        }
        break;
      }
      case 'find-student':
        close();
        clearFilters();
        query = $('#roster-search').value = $('#issue-name').value.trim();
        rows();
        $('#roster-search').focus();
        break;
      case 'new-student':
        await generate($('#issue-name').value, Number($('#issue-days').value), null, true);
        break;
      case 'show-ticket':
        show(found());
        break;
      case 'edit-group': {
        selection = found();
        if (!shareable(selection) || !selection.index || busy || pending) return;
        modal(
          'Cập nhật lớp',
          `<p class="lead">${esc(studentLabel(selection))}</p>
        <p>Giữ nguyên mã, thời hạn và bài đang làm. Để trống nếu muốn bỏ tên lớp.</p>
        <label class="field-label" for="edit-group">Lớp</label><input id="edit-group" maxlength="40" placeholder="Ví dụ 12A1" autocomplete="off" list="class-names" value="${esc(selection.group || '')}">
        <p id="class-error" role="alert"></p>`,
          btn('close', 'Quay lại', 'outline') + btn('save-group', 'Lưu lớp', 'primary'),
          'edit-class',
        );
        $('#edit-group').focus();
        return;
      }
      case 'save-group': {
        if (!selection || !$('#edit-group') || pending || busy) return;
        let group;
        try {
          group = C.label($('#edit-group').value);
        } catch (e) {
          $('#class-error').textContent = e.message;
          return;
        }
        if (group === (selection.group || '')) {
          close();
          return;
        }
        return generate(selection.name, null, selection, false, group);
      }
      case 'renew-ticket': {
        selection = found();
        if (!selection || busy || pending) return;
        modal(
          'Cấp lại mã học sinh',
          `<p class="lead">${esc(studentLabel(selection))}</p><p>Giữ bài đã lưu trên cùng trình duyệt. Mã cũ sẽ ngừng hoạt động khi đồng bộ mã mới.</p><label class="field-label" for="renew-group">Lớp (không bắt buộc)</label><input id="renew-group" maxlength="40" list="class-names" autocomplete="off" value="${esc(selection.group || '')}"><label class="field-label" for="renew-days">Thời hạn mã mới</label><select id="renew-days">${terms.map((d) => `<option value="${d}" ${d === 30 ? 'selected' : ''}>${d} ngày</option>`).join('')}</select>`,
          btn('close', 'Quay lại', 'outline') + btn('confirm-renew', 'Cấp lại', 'primary'),
        );
        break;
      }
      case 'confirm-renew':
        if (selection && $('#renew-days'))
          await generate(selection.name, Number($('#renew-days').value), selection);
        break;
      case 'copy-ticket': {
        if (!active || !$('#ticket-value')) return;
        try {
          await navigator.clipboard.writeText(active.code);
          if ($('#copy-status')) $('#copy-status').textContent = 'Đã sao chép mã học sinh.';
        } catch {
          $('#ticket-value')?.select();
          if ($('#copy-status'))
            $('#copy-status').textContent = 'Đã chọn mã. Nhấn Ctrl+C hoặc chọn Sao chép trên điện thoại.';
        }
        break;
      }
      case 'download-ticket': {
        if (!active || !$('#ticket-value')) return;
        download(active.code, 'Ma-hoc-sinh-' + active.name.replace(/[^\p{L}\p{N}]+/gu, '-') + '.txt');
        break;
      }
    }
  }
  function clear() {
    transfer = null;
    if (batchJob) batchJob.stopped = true;
    active = null;
    selection = null;
  }
  return { load, render, action, clear };
};
