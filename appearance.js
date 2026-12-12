// Resolve before paint. Hong Kong keeps UTC+8 year round.
window.portfolioLight = (() => {
  const root = document.documentElement;
  const clock = () => new Date(Date.now() + 8 * 3600 * 1000);
  function set(choice) {
    const preference = ['system', 'light', 'dark'].includes(choice) ? choice : 'hongkong';
    const hour = clock().getUTCHours();
    const sky = hour < 6 || hour >= 19 ? 'night' : hour < 9 ? 'morning' : hour >= 16 ? 'dusk' : 'day';
    const dark = preference === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches
      : preference === 'hongkong' ? sky === 'night' : preference === 'dark';
    root.dataset.sky = preference === 'hongkong' ? sky : dark ? 'night' : 'day';
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.themePreference = preference;
    document.querySelector('meta[name="theme-color"]').content = dark ? '#101b23' : '#f7f6f1';
    return preference;
  }
  let saved;
  try { saved = localStorage.getItem('field-notes-theme'); } catch { /* Default to the city clock. */ }
  set(saved);
  return {clock, set};
})();
