// Local PDF.js canvas viewer. PDF.js is loaded lazily from ./assets on the first open.
(function () {
  'use strict';

  var runtimePromise = null;
  var active = null;
  var maximumBytes = 100 * 1024 * 1024;
  var maximumPages = 2000;

  function checkSize(size) {
    if (!Number.isSafeInteger(size) || size < 1) throw new Error('Tệp PDF trống hoặc có dung lượng không hợp lệ.');
    if (size > maximumBytes) throw new Error('Tệp PDF vượt giới hạn 100 MiB. Hãy chia nhỏ tệp.');
  }

  function checkPages(pdf) {
    if (!Number.isSafeInteger(pdf.numPages) || pdf.numPages < 1 || pdf.numPages > maximumPages)
      throw new Error('PDF chỉ được có tối đa 2.000 trang. Hãy chia nhỏ tệp.');
  }

  function localAsset(name) {
    var base =
      (typeof document !== 'undefined' && document.baseURI) ||
      (typeof location !== 'undefined' && location.href) ||
      '';
    return new URL('assets/' + name, base).href;
  }

  function loadScript(url, marker) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[data-pdf-view-asset="' + marker + '"]');
      if (existing) {
        if (existing.dataset.loaded === 'true') {
          resolve();
          return;
        }
        existing.addEventListener(
          'load',
          function () {
            resolve();
          },
          { once: true },
        );
        existing.addEventListener(
          'error',
          function () {
            reject(new Error('Không tải được tệp PDF.js cục bộ.'));
          },
          { once: true },
        );
        return;
      }
      var script = document.createElement('script');
      script.async = false;
      script.src = url;
      script.dataset.pdfViewAsset = marker;
      script.dataset.loaded = 'false';
      script.addEventListener(
        'load',
        function () {
          script.dataset.loaded = 'true';
          resolve();
        },
        { once: true },
      );
      script.addEventListener(
        'error',
        function () {
          reject(new Error('Không tải được thư viện PDF.js tại ' + url));
        },
        { once: true },
      );
      (document.head || document.documentElement).appendChild(script);
    });
  }

  function loadPdfRuntime() {
    if (runtimePromise) return runtimePromise;
    runtimePromise = Promise.resolve()
      .then(async function () {
        if (!window.pdfjsWorker) await loadScript(localAsset('pdfjsWorker.js'), 'worker');
        if (!window.pdfjsLib) await loadScript(localAsset('pdfjsLib.js'), 'library');
        if (!window.pdfjsLib || !window.pdfjsLib.getDocument) {
          throw new Error('Thư viện PDF.js cục bộ không hợp lệ.');
        }
        // The worker bundle is a classic global. disableWorker makes PDF.js use its
        // fake-worker path, which reads WorkerMessageHandler from window.pdfjsWorker.
        if (window.pdfjsLib.GlobalWorkerOptions) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = localAsset('pdfjsWorker.js');
        }
        return window.pdfjsLib;
      })
      .catch(function (error) {
        runtimePromise = null;
        throw error;
      });
    return runtimePromise;
  }

  function createElement(tag, className, text) {
    var element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }

  function clearHost(host) {
    while (host.firstChild) host.removeChild(host.firstChild);
  }

  function showError(host, error) {
    clearHost(host);
    var box = createElement('div', 'pdf-error', 'Không thể mở đề PDF');
    var detail = createElement(
      'p',
      'pdf-error-detail',
      error && error.message ? error.message : 'Tệp PDF không hợp lệ hoặc không đọc được.',
    );
    box.appendChild(detail);
    host.appendChild(box);
  }

  function cancelRender(state) {
    if (!state || !state.renderTask) return;
    try {
      state.renderTask.cancel();
    } catch (_) {
      /* The task may already be complete. */
    }
    state.renderTask = null;
  }

  async function destroyState(state, emptyHost) {
    if (!state) return;
    state.closed = true;
    cancelRender(state);
    if (state.resizeObserver) state.resizeObserver.disconnect();
    if (state.pdf) {
      try {
        await state.pdf.destroy();
      } catch (_) {
        /* Best-effort cleanup. */
      }
    }
    if (emptyHost && state.host) clearHost(state.host);
  }

  function readableError(error) {
    if (!error) return 'Tệp PDF không hợp lệ hoặc không đọc được.';
    if (error.name === 'InvalidPDFException') return 'Tệp PDF không hợp lệ hoặc đã bị hỏng.';
    if (error.name === 'PasswordException') return 'PDF này yêu cầu mật khẩu nên chưa thể xem trong đề thi.';
    if (error.name === 'MissingPDFException') return 'Không tìm thấy dữ liệu PDF.';
    return error.message || 'Tệp PDF không hợp lệ hoặc không đọc được.';
  }

  function dataFromBlob(value) {
    try {
      checkSize(value instanceof ArrayBuffer || ArrayBuffer.isView(value) ? value.byteLength : value?.size);
    } catch (error) {
      return Promise.reject(error);
    }
    if (value instanceof ArrayBuffer) return Promise.resolve(new Uint8Array(value));
    if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(value)) {
      return Promise.resolve(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
    }
    if (value && typeof value.arrayBuffer === 'function') {
      return value.arrayBuffer().then(function (buffer) {
        checkSize(buffer.byteLength);
        return new Uint8Array(buffer);
      });
    }
    return Promise.reject(new Error('PDF cần là tệp Blob, File, ArrayBuffer hoặc Uint8Array.'));
  }

  function setButton(button, disabled) {
    button.disabled = !!disabled;
    button.setAttribute('aria-disabled', disabled ? 'true' : 'false');
  }

  async function renderPage(state, pageNumber) {
    if (state.closed || !state.pdf) return;
    const revision = ++state.revision;
    const samePage = state.pageNumber === pageNumber;
    const top = samePage ? state.stage.scrollTop / Math.max(1, state.canvas.clientHeight) : 0;
    const left = samePage ? state.stage.scrollLeft / Math.max(1, state.canvas.clientWidth) : 0;
    cancelRender(state);
    state.pageNumber = Math.min(Math.max(1, pageNumber), state.pdf.numPages);
    state.pageLabel.textContent = 'Trang ' + state.pageNumber + ' / ' + state.pdf.numPages;
    setButton(state.previous, state.pageNumber <= 1);
    setButton(state.next, state.pageNumber >= state.pdf.numPages);
    var page = await state.pdf.getPage(state.pageNumber);
    if (state.closed || revision !== state.revision) return;
    var unscaled = page.getViewport({ scale: 1 });
    var available = Math.max(240, state.stage.clientWidth - 24);
    var fit = available / unscaled.width;
    var scale = Math.min(4, fit * state.zoom);
    var viewport = page.getViewport({ scale: scale });
    var ratio = Math.min(
      Math.max(1, Math.min(2, window.devicePixelRatio || 1)),
      Math.sqrt(16000000 / (viewport.width * viewport.height)),
      15000 / Math.max(viewport.width, viewport.height),
    );
    if (!Number.isFinite(ratio) || ratio <= 0) throw new Error('Trang PDF không có kích thước hợp lệ.');
    state.canvas.width = Math.ceil(viewport.width * ratio);
    state.canvas.height = Math.ceil(viewport.height * ratio);
    state.canvas.style.width = Math.ceil(viewport.width) + 'px';
    state.canvas.style.height = Math.ceil(viewport.height) + 'px';
    state.canvas.setAttribute('aria-label', 'Trang ' + state.pageNumber + ' của đề PDF');
    var context = state.canvas.getContext('2d', { alpha: false });
    context.save();
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, state.canvas.width, state.canvas.height);
    context.restore();
    const task = (state.renderTask = page.render({
      canvasContext: context,
      viewport: viewport,
      transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0],
      background: 'white',
    }));
    try {
      await task.promise;
    } catch (error) {
      if (
        !state.closed &&
        revision === state.revision &&
        error &&
        error.name !== 'RenderingCancelledException'
      )
        throw error;
    } finally {
      if (state.renderTask === task) state.renderTask = null;
    }
    if (!state.closed && revision === state.revision) {
      state.stage.scrollTop = top * state.canvas.clientHeight;
      state.stage.scrollLeft = left * state.canvas.clientWidth;
    }
  }

  function controlsFor(state) {
    var toolbar = createElement('div', 'pdf-toolbar');
    toolbar.setAttribute('role', 'toolbar');
    var previous = createElement('button', 'pdf-button pdf-page-button', '‹ Trang trước');
    previous.type = 'button';
    previous.title = 'Trang trước';
    previous.addEventListener('click', function () {
      renderPage(state, state.pageNumber - 1).catch(function (error) {
        showError(state.host, error);
      });
    });
    var pageLabel = createElement('span', 'pdf-page-label', 'Đang tải…');
    pageLabel.setAttribute('aria-live', 'polite');
    var next = createElement('button', 'pdf-button pdf-page-button', 'Trang sau ›');
    next.type = 'button';
    next.title = 'Trang sau';
    next.addEventListener('click', function () {
      renderPage(state, state.pageNumber + 1).catch(function (error) {
        showError(state.host, error);
      });
    });
    var zoomGroup = createElement('span', 'pdf-zoom-group');
    var zoomOut = createElement('button', 'pdf-button pdf-zoom-button', '−');
    zoomOut.type = 'button';
    zoomOut.title = 'Thu nhỏ';
    zoomOut.setAttribute('aria-label', 'Thu nhỏ');
    var zoomText = createElement('span', 'pdf-zoom-label', 'Vừa khung');
    var zoomIn = createElement('button', 'pdf-button pdf-zoom-button', '+');
    zoomIn.type = 'button';
    zoomIn.title = 'Phóng to';
    zoomIn.setAttribute('aria-label', 'Phóng to');
    zoomOut.addEventListener('click', function () {
      state.zoom = Math.max(0.5, Math.round((state.zoom - 0.1) * 10) / 10);
      zoomText.textContent = Math.round(state.zoom * 100) + '%';
      renderPage(state, state.pageNumber).catch(function (error) {
        showError(state.host, error);
      });
    });
    zoomIn.addEventListener('click', function () {
      state.zoom = Math.min(3, Math.round((state.zoom + 0.1) * 10) / 10);
      zoomText.textContent = Math.round(state.zoom * 100) + '%';
      renderPage(state, state.pageNumber).catch(function (error) {
        showError(state.host, error);
      });
    });
    toolbar.append(previous, pageLabel, next, zoomGroup);
    zoomGroup.append(zoomOut, zoomText, zoomIn);
    state.previous = previous;
    state.next = next;
    state.pageLabel = pageLabel;
    return toolbar;
  }

  async function open(hostElement, blobOrFile) {
    if (!hostElement || typeof hostElement.appendChild !== 'function') return false;
    if (active) await destroyState(active, true);
    active = {
      host: hostElement,
      pdf: null,
      closed: false,
      pageNumber: 1,
      zoom: 1,
      revision: 0,
      renderTask: null,
      resizeObserver: null,
    };
    clearHost(hostElement);
    var state = active;
    try {
      var data = await dataFromBlob(blobOrFile);
      var pdfjsLib = await loadPdfRuntime();
      if (state.closed) return false;
      var loading = pdfjsLib.getDocument({ data: data, disableWorker: true, isEvalSupported: false });
      state.pdf = await loading.promise;
      checkPages(state.pdf);
      if (state.closed) {
        await state.pdf.destroy();
        return false;
      }
      var panel = createElement('div', 'pdf-panel');
      var toolbar = controlsFor(state);
      state.stage = createElement('div', 'pdf-stage');
      state.canvas = createElement('canvas', 'pdf-canvas');
      state.stage.appendChild(state.canvas);
      panel.append(toolbar, state.stage);
      hostElement.appendChild(panel);
      if (typeof ResizeObserver === 'function') {
        var pending,
          before = state.stage.clientWidth;
        state.resizeObserver = new ResizeObserver(function () {
          if (state.closed || pending || before === state.stage.clientWidth) return;
          pending = requestAnimationFrame(function () {
            pending = null;
            before = state.stage.clientWidth;
            renderPage(state, state.pageNumber).catch(function (error) {
              showError(state.host, error);
            });
          });
        });
        state.resizeObserver.observe(state.stage);
      }
      await renderPage(state, 1);
      return true;
    } catch (error) {
      if (loading) await loading.destroy().catch(() => {});
      if (!state.closed) showError(hostElement, new Error(readableError(error)));
      if (active === state) active = null;
      return false;
    }
  }

  async function close() {
    var state = active;
    active = null;
    await destroyState(state, true);
  }

  async function inspect(file) {
    const data = await dataFromBlob(file);
    const runtime = await loadPdfRuntime();
    const loading = runtime.getDocument({ data, isEvalSupported: false });
    try {
      const pdf = await loading.promise;
      checkPages(pdf);
      await pdf.getPage(1);
      return pdf.numPages;
    } catch (error) {
      throw new Error(readableError(error));
    } finally {
      await loading.destroy().catch(() => {});
    }
  }

  var api = { open: open, close: close, inspect: inspect };
  if (typeof window !== 'undefined') window.PdfView = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})();
