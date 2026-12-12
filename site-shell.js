(() => {
  'use strict';
  const root = document.documentElement;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const header = $('.masthead');
  const languageButton = $('[data-language]');
  const menuButton = $('.menu-toggle');
  const themeToggle = $('[data-theme-toggle]');
  const themeMenu = $('#theme-menu');
  const colorScheme = matchMedia('(prefers-color-scheme: dark)');
  let themePreference = root.dataset.themePreference;
  let wechatTrigger = null;
  const wechatDialog = $('.wechat-dialog');

  function updateThemeControls() {
    const zh = root.lang === 'zh';
    const labels = zh ? {system:'跟随系统',light:'浅色',dark:'深色'} : {system:'Follow system',light:'Light',dark:'Dark'};
    const actual = zh ? (root.dataset.theme === 'dark' ? '当前深色' : '当前浅色') : (root.dataset.theme === 'dark' ? 'currently dark' : 'currently light');
    const label = `${zh ? '外观' : 'Appearance'}: ${labels[themePreference]} · ${actual}`;
    themeToggle.setAttribute('aria-label', label);
    themeToggle.title = label;
    $('[data-theme-icon]').src = `assets/theme-${themePreference}.svg`;
    themeMenu.setAttribute('aria-label', zh ? '颜色主题' : 'Color theme');
    $$('[data-theme-choice]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.themeChoice === themePreference)));
  }
  function applyTheme(preference, persist = false) {
    root.classList.add('theme-changing');
    themePreference = portfolioLight.set(preference);
    updateThemeControls();
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-changing')));
    if (persist) {
      try { localStorage.setItem('field-notes-theme', themePreference); } catch { /* Optional preference. */ }
    }
  }
  const cityClock = $('[data-clock]');
  function updateClock() {
    if (document.hidden) return;
    const time = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(11,16);
    cityClock.dateTime = time;
    cityClock.textContent = time;
  }
  if (cityClock) {
    updateClock();
    setInterval(updateClock, 30000);
    document.addEventListener('visibilitychange', updateClock);
  }

  function closeThemeMenu(restoreFocus = false) {
    themeMenu.hidden = true;
    themeToggle.setAttribute('aria-expanded','false');
    if (restoreFocus) themeToggle.focus({preventScroll:true});
  }
  function closeMenu(restoreFocus = false) {
    header.classList.remove('menu-open');
    menuButton.setAttribute('aria-expanded','false');
    menuButton.setAttribute('aria-label', root.lang === 'zh' ? '打开菜单' : 'Open menu');
    if (restoreFocus) menuButton.focus({preventScroll:true});
  }
  function updateWechat() {
    if (!wechatDialog) return;
    const zh = root.lang === 'zh';
    const image = $('[data-wechat-image]');
    const source = `assets/wechat${zh ? '' : '_en'}.jpg`;
    image.src = source;
    image.alt = zh ? 'William 的微信二维码' : "William's WeChat QR code";
    $('[data-wechat-download]').href = source;
  }
  function updateLocalLinks() {
    $$('[data-local-link]').forEach(link => {
      const href = link.dataset.localLink;
      const target = href.startsWith('./#') ? 'index.html' + href.slice(2) : href;
      const url = new URL(target, location.href);
      url.searchParams.set('lang', root.lang);
      link.href = url.href;
    });
    const invitation = $('[data-photo-invitation]');
    if (invitation) {
      const subject = root.lang === 'zh' ? '香港的黄昏，推荐一个拍照的地方' : 'A spot to photograph Hong Kong at dusk';
      invitation.href = 'mailto:js6363@columbia.edu?subject=' + encodeURIComponent(subject);
    }
    $$('[data-cv-link]').forEach(link => { link.href = link.dataset[root.lang === 'zh' ? 'hrefZh' : 'hrefEn']; });
  }
  function setLanguage(language) {
    root.lang = language === 'zh' ? 'zh' : 'en';
    $$('[data-en][data-zh]').forEach(node => { node.innerHTML = node.dataset[root.lang]; });
    $$('[data-aria-en][data-aria-zh]').forEach(node => node.setAttribute('aria-label', node.dataset[root.lang === 'zh' ? 'ariaZh' : 'ariaEn']));
    $$('[data-alt-en][data-alt-zh]').forEach(image => {
      image.alt = image.dataset[root.lang === 'zh' ? 'altZh' : 'altEn'];
    });
    languageButton.setAttribute('aria-label', root.lang === 'en' ? 'Switch to Chinese' : 'Switch to English');
    menuButton.setAttribute('aria-label', header.classList.contains('menu-open') ? (root.lang === 'zh' ? '关闭菜单' : 'Close menu') : (root.lang === 'zh' ? '打开菜单' : 'Open menu'));
    if (document.body.dataset.titleEn) document.title = document.body.dataset[root.lang === 'zh' ? 'titleZh' : 'titleEn'];
    updateThemeControls();
    updateWechat();
    updateLocalLinks();
    const url = new URL(location.href);
    url.searchParams.set('lang', root.lang);
    history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);
    try { localStorage.setItem('field-notes-language', root.lang); } catch { /* Optional preference. */ }
    document.dispatchEvent(new CustomEvent('field-notes:language', {detail:root.lang}));
  }

  themeToggle.addEventListener('click', () => {
    closeMenu();
    const open = themeMenu.hidden;
    themeMenu.hidden = !open;
    themeToggle.setAttribute('aria-expanded', String(open));
  });
  $$('[data-theme-choice]').forEach(button => button.addEventListener('click', () => {
    applyTheme(button.dataset.themeChoice, true);
    closeThemeMenu(true);
  }));
  colorScheme.addEventListener('change', () => { if (themePreference === 'system') applyTheme('system'); });
  addEventListener('storage', event => {
    if (event.key === 'field-notes-theme') applyTheme(event.newValue);
    if (event.key === 'field-notes-language') setLanguage(event.newValue);
  });
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    try {
      applyTheme(localStorage.getItem('field-notes-theme'));
      setLanguage(localStorage.getItem('field-notes-language') || root.lang);
    } catch { applyTheme(themePreference); updateLocalLinks(); }
  });
  languageButton.addEventListener('click', () => setLanguage(root.lang === 'en' ? 'zh' : 'en'));
  menuButton.addEventListener('click', () => {
    closeThemeMenu();
    const open = !header.classList.contains('menu-open');
    header.classList.toggle('menu-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? (root.lang === 'zh' ? '关闭菜单' : 'Close menu') : (root.lang === 'zh' ? '打开菜单' : 'Open menu'));
  });
  $$('.main-nav a').forEach(link => link.addEventListener('click', () => closeMenu()));
  matchMedia('(max-width:600px)').addEventListener('change', () => closeMenu());
  document.addEventListener('click', event => {
    if (!themeToggle.parentElement.contains(event.target)) closeThemeMenu();
    if (!header.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!themeMenu.hidden) closeThemeMenu(true);
    if (header.classList.contains('menu-open')) closeMenu(true);
  });

  if (wechatDialog) {
    $$('[data-wechat-open]').forEach(button => button.addEventListener('click', () => {
      wechatTrigger = button;
      updateWechat();
      wechatDialog.showModal();
      document.body.classList.add('modal-open');
      $('[data-wechat-close]').focus();
    }));
    $('[data-wechat-close]').addEventListener('click', () => wechatDialog.close());
    wechatDialog.addEventListener('close', () => {
      if (!$('dialog[open]')) document.body.classList.remove('modal-open');
      wechatTrigger?.focus({preventScroll:true});
    });
    wechatDialog.addEventListener('click', event => {
      if (event.target !== wechatDialog) return;
      const rect = wechatDialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) wechatDialog.close();
    });
  }

  if (document.body.classList.contains('interior-page')) {
    header.classList.add('is-scrolled');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } });
      }, {threshold:.06});
      $$('.reveal').forEach(element => observer.observe(element));
      root.classList.add('motion-ready');
    }
  }
  let language;
  try { language = localStorage.getItem('field-notes-language'); } catch { /* Optional preference. */ }
  const requested = new URLSearchParams(location.search).get('lang');
  const restoredNavigation = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
  applyTheme(themePreference);
  setLanguage(restoredNavigation ? (language || requested) : (['en','zh'].includes(requested) ? requested : language));
})();
