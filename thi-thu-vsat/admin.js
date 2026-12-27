'use strict';
// No signing material is written to local storage. Only the encrypted device roster is saved.
window.createExamAdmin = ({ account, btn, icon, esc, modal, close, notify, timeOf }) => {
  if (!account.admin || typeof account.issue !== 'function') return null;
  const $ = (s) => document.querySelector(s);
  const storage = 'thithu.owner.codes.' + window.ExamVault.site;
  const terms = [1, 7, 30, 90, 180, 365];
  let roster = [],
    unavailable = false,
    storageFailure = false,
    active = null,
    renewal = null,
    query = '';
  let lastValue = null;
  async function readRoster(file) {
    const items = await account.openRoster(file);
    if (
      !Array.isArray(items) ||
      !items.every(
        (r) =>
          r &&
          /^[a-f0-9-]{36}$/.test(r.id) &&
          typeof r.name === 'string' &&
          r.name.length > 0 &&
          r.name.length <= 60 &&
          typeof r.code === 'string' &&
          r.code.length < 2400 &&
          /^[\w-]+\.[\w-]+\.[\w-]+$/.test(r.code) &&
          Number.isSafeInteger(r.expires) &&
          Number.isSafeInteger(r.issued) &&
          r.expires > r.issued,
      )
    )
      throw Error();
    return items;
  }
  const merge = (...sets) => {
    const byId = new Map();
    for (const item of sets.flat())
      if (!byId.has(item.id) || byId.get(item.id).issued < item.issued) byId.set(item.id, item);
    return [...byId.values()].sort((a, b) => b.issued - a.issued);
  };
  async function load() {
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
    if (!file) return;
    input.value = '';
    input.disabled = true;
    try {
      if (!file.size || file.size > 16 * 1024 * 1024) throw Error();
      const items = await readRoster((await file.text()).trim());
      if (!input.isConnected) return;
      await store(items, true);
      if (!input.isConnected) return;
      query = $('#roster-search').value = '';
      rows();
      notify(
        unavailable || storageFailure
          ? 'Đã mở danh sách tạm thời. Trình duyệt không lưu được dữ liệu.'
          : 'Đã gộp danh sách. Các mã mới hơn được giữ lại.',
        unavailable || storageFailure,
      );
    } catch {
      if (input.isConnected)
        notify('Không mở được bản sao lưu. Hãy chọn đúng tệp .vsat của kho đề này.', true);
    } finally {
      input.disabled = false;
    }
  }
  function rows() {
    if (!$('#code-list')) return;
    const shown = roster.filter((r) => window.ExamStudy.matches(query, r.name));
    $('#code-total').textContent = shown.length;
    $('#roster-export').disabled = !roster.length;
    const count = new Map();
    for (const r of roster) count.set(r.name.toLowerCase(), (count.get(r.name.toLowerCase()) || 0) + 1);
    $('#code-list').innerHTML =
      shown
        .map((r) => {
          const expired = r.expires <= Date.now();
          const suffix = count.get(r.name.toLowerCase()) > 1 ? ' · ' + r.id.slice(0, 5) : '';
          const attrs = `data-student="${esc(r.id)}"`;
          return `<article class="roster-row"><span class="avatar">${esc([...r.name][0].toUpperCase())}</span>
        <div><h3>${esc(r.name + suffix)}</h3><p class="${expired ? 'past-due' : ''}">${expired ? 'Đã hết hạn' : 'Hết hạn'} ${timeOf(r.expires)}</p></div>
        <div class="row-buttons">${expired ? '' : btn('show-ticket', 'Xem mã', 'text', attrs)}${btn('renew-ticket', 'Cấp lại', 'outline', attrs)}</div></article>`;
        })
        .join('') ||
      `<div class="roster-empty"><div class="feature-icon">${icon('GraduationCap', 26)}</div><h3>${roster.length ? 'Không tìm thấy học sinh' : 'Chưa có mã nào trên máy này'}</h3><p>${roster.length ? 'Thử tìm bằng một phần tên.' : 'Mã bạn tạo sẽ xuất hiện tại đây.'}</p></div>`;
    $('#roster-alert').textContent =
      unavailable || storageFailure
        ? 'Không thể lưu danh sách trên trình duyệt này. Hãy tải tệp mã trước khi rời trang.'
        : '';
  }
  function render() {
    renewal = null;
    $('#main').innerHTML =
      `<section class="collection admin-view"><div class="shelf-heading"><div><h1>Cấp mã học sinh</h1><p>Quản lý quyền làm đề của từng học sinh.</p></div>${btn('library', icon('LibraryBig', 17) + 'Kho đề thi', 'outline')}</div>
      <div class="admin-layout"><div class="panel issue-card">
        <h2>${icon('UserRoundPen', 21)} Tạo mã truy cập</h2>
        <form id="issue-form" autocomplete="off"><label for="issue-name">Tên học sinh</label><input id="issue-name" maxlength="60" required placeholder="Ví dụ Nguyễn Minh Anh" autocomplete="off">
        <label for="issue-days">Thời hạn sử dụng</label><select id="issue-days">${terms.map((d) => `<option value="${d}" ${d === 30 ? 'selected' : ''}>${d} ngày</option>`).join('')}</select>
        <div id="issue-error" role="alert"></div><button type="submit" class="primary wide">${icon('Plus', 18)}Tạo mã học sinh</button></form>
        <p class="note">Chỉ gửi tên và mã học sinh qua kênh riêng. Không gửi tệp khóa quản trị.</p>
        <p class="note">Cấp lại mã giữ nguyên tiến độ trên cùng trình duyệt. Mã cũ vẫn có hiệu lực đến hạn.</p>
      </div><div class="panel roster-card"><div class="roster-header"><h2>Danh sách đã cấp <span id="code-total"></span></h2>
        <div class="shelf-search">${icon('Search', 17)}<input type="search" id="roster-search" aria-label="Tìm học sinh" placeholder="Tìm học sinh…" value="${esc(query)}" maxlength="60" autocomplete="off"></div></div>
        <p class="note">Danh sách được mã hóa trên trình duyệt này. Điểm của học sinh được lưu trên thiết bị làm bài.</p>
        <div class="roster-tools">${btn('backup-roster', icon('Download', 16) + 'Sao lưu', 'text', 'id="roster-export" title="Tải bản sao lưu đã mã hóa"')}
        <label>${icon('FileUp', 16)}Khôi phục<input type="file" id="roster-import" accept=".vsat" aria-label="Khôi phục danh sách từ bản sao lưu .vsat"></label></div>
        <p id="roster-alert" role="alert"></p><div id="code-list"></div></div></div></section>`;
    rows();
    $('#roster-import').onchange = importRoster;
    $('#roster-search').oninput = (e) => {
      query = e.target.value;
      rows();
    };
    $('#issue-form').onsubmit = (e) => {
      e.preventDefault();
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
  function show(r) {
    if (!r) return;
    active = r;
    modal(
      'Mã truy cập của học sinh',
      `<div class="ticket-head"><span class="feature-icon">${icon('GraduationCap', 25)}</span><div><h3>${esc(r.name)}</h3><p>Hết hạn ${timeOf(r.expires)}</p></div></div>
      <label class="field-label" for="ticket-value">Mã học sinh</label><textarea id="ticket-value" rows="4" spellcheck="false" readonly>${esc(r.code)}</textarea>
      <div class="ticket-actions">${btn('download-ticket', icon('Download', 17) + 'Tải tệp .txt', 'outline')}${btn('copy-ticket', icon('ClipboardList', 17) + 'Sao chép mã', 'primary')}</div>
      <p id="copy-status" role="status"></p><p class="note">Gửi riêng tên <b>${esc(r.name)}</b> kèm mã hoặc tệp .txt. Học sinh mở trang thi, nhập đúng tên rồi dán mã hoặc chọn tệp.</p>
      ${unavailable || storageFailure ? '<p class="past-due">Không lưu được trên máy này. Hãy tải tệp mã trước khi đóng.</p>' : ''}`,
      btn('close', 'Xong', 'outline'),
      'ticket-dialog',
    );
  }
  let generating = false;
  async function generate(name, days, id) {
    if (generating || !$('#issue-form')) return;
    const form = $('#issue-form');
    const submit = form.querySelector('button');
    generating = submit.disabled = true;
    $('#issue-error').textContent = '';
    close();
    try {
      const entry = await account.issue(name, days, id);
      await store([entry]);
      if (!form.isConnected) return;
      form.reset();
      query = $('#roster-search').value = '';
      rows();
      show(entry);
    } catch (error) {
      if (form.isConnected)
        $('#issue-error').textContent = /^Tên |^Hãy chọn/.test(error.message)
          ? error.message
          : 'Chưa tạo được mã. Hãy thử lại.';
    } finally {
      generating = submit.disabled = false;
    }
  }
  async function action(a, el) {
    const found = () => roster.find((r) => r.id === el.dataset.student);
    switch (a) {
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
        query = $('#roster-search').value = $('#issue-name').value.trim();
        rows();
        $('#roster-search').focus();
        break;
      case 'new-student':
        await generate($('#issue-name').value, Number($('#issue-days').value));
        break;
      case 'show-ticket':
        show(found());
        break;
      case 'renew-ticket': {
        renewal = found();
        if (!renewal) return;
        modal(
          'Cấp lại mã học sinh',
          `<p class="lead">${esc(renewal.name)}</p><p>Giữ tiến độ đã lưu. Mã cũ vẫn dùng được đến hạn.</p><label class="field-label" for="renew-days">Thời hạn mã mới</label><select id="renew-days">${terms.map((d) => `<option value="${d}" ${d === 30 ? 'selected' : ''}>${d} ngày</option>`).join('')}</select>`,
          btn('close', 'Quay lại', 'outline') + btn('confirm-renew', 'Cấp lại', 'primary'),
        );
        break;
      }
      case 'confirm-renew':
        if (renewal) await generate(renewal.name, Number($('#renew-days').value), renewal.id);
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
    active = null;
    renewal = null;
  }
  return { load, render, action, clear };
};
