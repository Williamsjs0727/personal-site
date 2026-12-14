// Resolve before first paint. Missing or retired preferences follow the device.
window.portfolioLight = (() => {
  const root = document.documentElement;
  function set(choice, persist = false) {
    const preference = ['light', 'dark'].includes(choice) ? choice : 'system';
    const dark = preference === 'dark' ||
      (preference === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.themePreference = preference;
    document.querySelector('meta[name="theme-color"]').content = dark ? '#101b23' : '#f7f6f1';
    if (persist) {
      try {localStorage.setItem('field-notes-theme',preference)} catch { /* session only */ }
    }
    window.dispatchEvent(new CustomEvent('harbour:theme'));
    return preference;
  }
  let saved;
  try { saved = localStorage.getItem('field-notes-theme'); } catch { /* System default. */ }
  set(saved);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (root.dataset.themePreference === 'system') set('system');
  });
  addEventListener('storage', event => { if (event.key === 'field-notes-theme') set(event.newValue); });
  addEventListener('pageshow', event => {
    if(event.persisted)try{set(localStorage.getItem('field-notes-theme'))}catch{/* session only */}
  });
  return {set};
})();
