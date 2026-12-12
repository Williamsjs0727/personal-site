// Resolve before first paint. Missing or retired preferences follow the device.
window.portfolioLight = (() => {
  const root = document.documentElement;
  function set(choice) {
    const preference = ['light', 'dark'].includes(choice) ? choice : 'system';
    const dark = preference === 'dark' ||
      (preference === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.themePreference = preference;
    document.querySelector('meta[name="theme-color"]').content = dark ? '#101b23' : '#f7f6f1';
    return preference;
  }
  let saved;
  try { saved = localStorage.getItem('field-notes-theme'); } catch { /* System default. */ }
  set(saved);
  return {set};
})();
