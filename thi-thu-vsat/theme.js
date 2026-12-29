// Light / Dark theme preference shared across login gate and exam workspace.
(() => {
  'use strict';
  const STORAGE_KEY = 'thithu.theme';

  function readTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {}
    return 'light';
  }

  function applyTheme(theme) {
    const mode = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = mode;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#0c1621' : '#007d75');
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {}
    return mode;
  }

  applyTheme(readTheme());

  window.ThiThuTheme = Object.freeze({
    current: () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
    toggle: () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'),
    apply: applyTheme,
  });
})();
