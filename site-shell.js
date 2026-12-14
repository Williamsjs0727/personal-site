(() => {
  'use strict';
  const root = document.documentElement;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const header = $('.site-head');
  const languageButton = $('[data-language]');
  const menuButton = $('.burger');
  const themeToggle = $('[data-theme-toggle]');
  const themeMenu = $('#theme-menu');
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
  window.addEventListener('harbour:theme', () => {
    themePreference = root.dataset.themePreference;
    updateThemeControls();
  });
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
    header.classList.remove('open');
    menuButton.firstElementChild.src='assets/menu.svg';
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
      const target = href;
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
    root.lang = language === 'en' ? 'en' : 'zh';
    $$('[data-en][data-zh]').forEach(node => { node.innerHTML = node.dataset[root.lang]; });
    $$('[data-aria-en][data-aria-zh]').forEach(node => node.setAttribute('aria-label', node.dataset[root.lang === 'zh' ? 'ariaZh' : 'ariaEn']));
    $$('[data-alt-en][data-alt-zh]').forEach(image => {
      image.alt = image.dataset[root.lang === 'zh' ? 'altZh' : 'altEn'];
    });
    languageButton.setAttribute('aria-label', root.lang === 'en' ? '切换到中文' : 'Switch to English');
    menuButton.setAttribute('aria-label', header.classList.contains('open') ? (root.lang === 'zh' ? '关闭菜单' : 'Close menu') : (root.lang === 'zh' ? '打开菜单' : 'Open menu'));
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

  themeToggle.parentElement.addEventListener('focusout', e=>{
    if(!themeToggle.parentElement.contains(e.relatedTarget))closeThemeMenu();
  });
  themeToggle.addEventListener('click', () => {
    closeMenu();
    const open = themeMenu.hidden;
    themeMenu.hidden = !open;
    themeToggle.setAttribute('aria-expanded', String(open));
  });
  $$('[data-theme-choice]').forEach(button => button.addEventListener('click', () => {
    portfolioLight.set(button.dataset.themeChoice, true);
    closeThemeMenu(true);
  }));

  addEventListener('storage', event => {
    if (event.key === 'field-notes-language') setLanguage(event.newValue);
  });
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    try {
      setLanguage(localStorage.getItem('field-notes-language') || root.lang);
    } catch { updateLocalLinks(); }
  });
  languageButton.addEventListener('click', () => setLanguage(root.lang === 'en' ? 'zh' : 'en'));
  menuButton.addEventListener('click', () => {
    closeThemeMenu();
    const open = !header.classList.contains('open');
    header.classList.toggle('open', open);
    menuButton.firstElementChild.src=open?'assets/close.svg':'assets/menu.svg';
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? (root.lang === 'zh' ? '关闭菜单' : 'Close menu') : (root.lang === 'zh' ? '打开菜单' : 'Open menu'));
  });
  $$('.site-head nav a').forEach(link => link.addEventListener('click', () => closeMenu()));
  matchMedia('(max-width:760px)').addEventListener('change', () => closeMenu());
  document.addEventListener('click', event => {
    if (!themeToggle.parentElement.contains(event.target)) closeThemeMenu();
    if (!header.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!themeMenu.hidden) closeThemeMenu(true);
    if (header.classList.contains('open')) closeMenu(true);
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
    const cover = $('.photography-cover, .experience-cover');
    function alignNav(){
      const inside = cover && cover.getBoundingClientRect().bottom > header.offsetHeight / 2;
      header.classList.toggle('on-paper', !inside);
      header.classList.toggle('solid', scrollY>header.offsetHeight*.55);
    }
    window.addEventListener('scroll', alignNav, {passive:true});
    window.addEventListener('resize', alignNav);
    header.addEventListener('focusout', e=>{if(!header.contains(e.relatedTarget))closeMenu()});
    alignNav();
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } });
      }, {threshold:.06});
      $$('.reveal').forEach(element => observer.observe(element));
      root.classList.add('motion-ready');
    }
  }
  const back = $('.case-back')
  const visit = history.state?.galleryVisit
  const wall = './?piece=' + document.body.dataset.case + '#projects'
  if (back && document.body.dataset.case !== 'domie') $('.end-gallery').dataset.localLink = wall
  if (window === window.top && back && (visit || document.body.dataset.case !== 'domie')) {
    const label = back.querySelector('span')
    label.dataset.zh = '返回展位'
    label.dataset.en = 'Back to exhibit'
    // A direct case link has no parent gallery. Its own wall is the destination.
    back.dataset.localLink = visit?.home || wall
  }
  // A hard refresh loads the canonical case document. The gallery is still
  // the previous history entry, but the visitor may have changed works.
  if (window === window.top && visit && back) {
    addEventListener('popstate', event => {
      if (event.state?.booth && location.pathname === '/') {
        history.scrollRestoration = 'manual'
        if (visit.exhibit !== undefined) {
          const booth = {...event.state.booth, anchor:'projects', offset:0}
          history.replaceState({...event.state, booth, exhibit:visit.exhibit, catalog:false}, '', back.href)
        }
        location.reload()
      }
    })
    back.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return
      event.preventDefault()
      history.back()
    })
  }
  let language;
  try { language = localStorage.getItem('field-notes-language'); } catch { /* Optional preference. */ }
  const requested = new URLSearchParams(location.search).get('lang');
  const restoredNavigation = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';

  setLanguage(restoredNavigation ? (language || requested) : (['en','zh'].includes(requested) ? requested : language));
})();
