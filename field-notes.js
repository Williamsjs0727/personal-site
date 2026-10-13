(() => {
  'use strict';
  const root = document.documentElement;
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrowScreen = matchMedia('(max-width: 767px)');
  const finePointer = matchMedia('(pointer: fine)');
  const header = $('.masthead');
  const journey = $('.gallery-journey');
  const viewport = $('.gallery-viewport');
  const camera = $('.gallery-camera');
  const portrait = $('.gallery-portrait');
  const heroCopy = $('.hero-copy');
  const workCopy = $('.journey-work');
  const hotspot = $('.exhibit-hotspot');
  const projectDialog = $('.project-dialog');
  const photoDialog = $('.photo-dialog');
  const navLinks = $$('.main-nav a');
  const navSections = navLinks.map(link => $(link.getAttribute('href')));
  let activeProject = null;
  let activePhoto = '11';
  let dialogTrigger = null;

  const projects = {
    domie: {
      title: ['Domie', 'Domie'], category: ['Spatial product / CAD', '空间产品 / CAD'],
      description: ['What else could a New York rooftop become? Domie explores a sheltered space above the city, using a three-dimensional model to make the idea tangible.', '纽约的屋顶，还能成为怎样的空间？Domie 探索城市上方的遮蔽空间，通过三维建模，让一个想法变得可见。'],
      detail: ['Explore the original project presentation for the concept and model in context.', '查看原始项目展示，了解设计概念与模型。'],
      image: 'assets/domie-cad.webp', alt: 'Domie rooftop structure CAD model',
      url: 'https://youtu.be/VNLKsv6CtYw', action: ['Watch the project', '观看项目展示']
    },
    enno: {
      title: ['A little less indecision.', '让选择，简单一点。'], category: ['Product / Experience', '产品 / 体验'],
      description: ['A decision-making app prototype: an exploration of how an interface can help people move from alternatives to a choice.', '一个辅助决策的应用原型：探索界面如何帮助人们梳理选项，迈向选择。'],
      detail: ['Open the original interactive prototype to explore the screens and flow.', '打开原始交互原型，浏览页面与操作流程。'],
      image: 'assets/enino.png', alt: 'ENNO decision-making app prototype',
      url: 'https://js.design/f/KM63Du?p=YE90lv-dKO', action: ['Open the prototype', '打开交互原型']
    },
    nyc: {
      title: ['Finding a place in NYC.', '在纽约，找到理想住处。'], category: ['Data / City life', '数据 / 城市生活'],
      description: ['An apartment-search analysis that brings a data perspective to finding a place in New York City.', '用数据分析的视角，探索在纽约寻找住处这件事。'],
      detail: ['See the original project repository for the analysis, methods and supporting work.', '在原始项目仓库中查看分析方法与相关内容。'],
      image: 'assets/analytics-map.png', alt: 'New York apartment-search data analysis map',
      url: 'https://github.com/Williamsjs0727/Group1-Final-Project', action: ['Explore the analysis', '查看分析项目']
    }
  };
  const photos = {
    '11': {title:'Oceanside', place:'California', alt:'Oceanside stage and illuminated pier after dark'},
    '05': {title:'Santa Monica', place:'California', alt:'Santa Monica shoreline in soft afternoon light'},
    '14': {title:'London', place:'England', alt:'London Eye and Westminster skyline across the river'}
  };
  const langIndex = () => root.lang === 'zh' ? 1 : 0;
  function renderProject() {
    if (!activeProject) return;
    const project = projects[activeProject];
    const language = langIndex();
    $('#project-dialog-title').textContent = project.title[language];
    $('[data-dialog-category]').textContent = project.category[language];
    $('[data-dialog-description]').textContent = project.description[language];
    $('[data-dialog-detail]').textContent = project.detail[language];
    $('[data-dialog-image]').src = project.image;
    $('[data-dialog-image]').alt = project.alt;
    $('[data-dialog-link]').href = project.url;
    $('[data-dialog-link-label]').textContent = project.action[language];
  }
  document.addEventListener('field-notes:language', () => { renderProject(); scheduleFrame(); });

  $$('[data-project]').forEach(button => button.addEventListener('click', () => {
    activeProject = button.dataset.project;
    dialogTrigger = button;
    renderProject();
    projectDialog.showModal();
    document.body.classList.add('modal-open');
    $('[data-close-dialog]').focus();
  }));
  $('[data-close-dialog]').addEventListener('click', () => projectDialog.close());
  function onDialogClose() {
    document.body.classList.remove('modal-open');
    dialogTrigger?.focus({preventScroll:true});
  }
  projectDialog.addEventListener('close', onDialogClose);
  photoDialog.addEventListener('close', onDialogClose);
  [projectDialog, photoDialog].forEach(dialog => dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  }));
  const mainPhoto = $('[data-main-photo]');
  const photoChoices = $$('[data-photo]');
  let photoRequest = 0;
  let photoAnimation;
  photoChoices.forEach(button => button.addEventListener('click', async () => {
    const id = button.dataset.photo;
    if (id === activePhoto) return;
    const request = ++photoRequest;
    const source = `assets/photo-${id}.webp`;
    const loaded = new Image();
    loaded.src = source;
    try { await loaded.decode(); } catch { return; }
    if (request !== photoRequest) return;
    activePhoto = id;
    mainPhoto.src = source;
    mainPhoto.alt = photos[id].alt;
    $('[data-photo-title]').textContent = photos[id].title;
    $('[data-photo-place]').textContent = photos[id].place;
    photoChoices.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    photoAnimation?.cancel();
    if (!reduceMotion.matches) photoAnimation = mainPhoto.animate([{opacity:.4, transform:'scale(1.018)'},{opacity:1, transform:'scale(1)'}],{duration:650,easing:'cubic-bezier(.2,.7,.2,1)'});
  }));
  $('.photo-expand').addEventListener('click', event => {
    dialogTrigger = event.currentTarget;
    $('[data-full-photo]').src = mainPhoto.src;
    $('[data-full-photo]').alt = mainPhoto.alt;
    $('[data-full-caption]').textContent = `${photos[activePhoto].title} · ${photos[activePhoto].place} — © Jingshan Shi`;
    photoDialog.showModal();
    document.body.classList.add('modal-open');
  });
  $('[data-close-photo]').addEventListener('click', () => photoDialog.close());

  const clamp = value => Math.max(0, Math.min(1, value));
  function smooth(start, end, value) {
    const t = clamp((value - start) / (end - start));
    return t * t * (3 - 2 * t);
  }
  let pendingFrame = false;
  let mouseX = 0, mouseY = 0, easedX = 0, easedY = 0;
  let workIsVisible = false;
  function setWorkVisibility(visible) {
    if (visible === workIsVisible) return;
    workIsVisible = visible;
    workCopy.setAttribute('aria-hidden', String(!visible));
    workCopy.inert = !visible;
    viewport.classList.toggle('is-work', visible);
  }
  function renderFrame() {
    pendingFrame = false;
    const canAnimate = !reduceMotion.matches && !narrowScreen.matches;
    const bounds = journey.getBoundingClientRect();
    const travel = Math.max(1, journey.offsetHeight - viewport.offsetHeight);
    const progress = canAnimate ? clamp(-bounds.top / travel) : 0;
    header.classList.toggle('is-scrolled', scrollY > 55);
    if (canAnimate && bounds.bottom > 0) {
      easedX += (mouseX - easedX) * .12;
      easedY += (mouseY - easedY) * .12;
      const pointerStrength = 1 - progress;
      camera.style.transform = `translate3d(${easedX * -4 * pointerStrength}px,${easedY * -3 * pointerStrength}px,0) scale(${1 + progress * .37})`;
      portrait.style.transform = `translate3d(calc(-50% + ${easedX * 9 * pointerStrength - progress * 115}px),${easedY * 4 * pointerStrength + progress * 25}px,0) scale(${1 + progress * .08})`;
      portrait.style.opacity = String(1 - smooth(.18,.62,progress));
      const introOpacity = 1 - smooth(.12,.45,progress);
      heroCopy.style.opacity = String(introOpacity);
      heroCopy.style.transform = `translateY(${-progress * 55}px)`;
      heroCopy.inert = introOpacity < .1;
      hotspot.style.opacity = String(1 - smooth(.23,.43,progress));
      hotspot.inert = progress > .37;
      workCopy.style.opacity = String(smooth(.40,.70,progress));
      workCopy.style.transform = `translateY(${(1 - smooth(.40,.75,progress)) * 25}px)`;
      setWorkVisibility(progress > .60);
      if (Math.abs(mouseX - easedX) > .005 || Math.abs(mouseY - easedY) > .005) scheduleFrame();
    } else if (!canAnimate) {
      camera.style.transform = '';
      portrait.style.transform = '';
      portrait.style.opacity = '';
      heroCopy.style.opacity = '';
      heroCopy.style.transform = '';
      heroCopy.inert = false;
      hotspot.style.opacity = '';
      hotspot.inert = false;
      workCopy.style.opacity = '0';
      setWorkVisibility(false);
    }
    let current = -1;
    navSections.forEach((section, index) => { if (section.getBoundingClientRect().top <= innerHeight * .40) current = index; });
    navLinks.forEach((link, index) => {
      if (index === current) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
    const chapterIndex = current >= 2 ? 2 : (progress > .5 || current >= 0 ? 1 : 0);
    $$('.chapter-nav a').forEach((link,index) => {
      if (index === chapterIndex) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  function scheduleFrame() {
    if (pendingFrame) return;
    pendingFrame = true;
    requestAnimationFrame(renderFrame);
  }
  viewport.addEventListener('pointermove', event => {
    if (!finePointer.matches || reduceMotion.matches || narrowScreen.matches) return;
    mouseX = event.clientX / innerWidth - .5;
    mouseY = event.clientY / innerHeight - .5;
    scheduleFrame();
  },{passive:true});
  viewport.addEventListener('pointerleave', () => { mouseX = mouseY = 0; scheduleFrame(); });
  $('[data-explore]').addEventListener('click', event => {
    if (reduceMotion.matches || narrowScreen.matches) return;
    event.preventDefault();
    const top = journey.getBoundingClientRect().top + scrollY;
    const travel = journey.offsetHeight - viewport.offsetHeight;
    window.addEventListener('scrollend', () => {
      if (workIsVisible) $('button', workCopy).focus({preventScroll:true});
    }, {once:true});
    window.scrollTo({top:top + travel * .86,behavior:'smooth'});
  });
  addEventListener('scroll',scheduleFrame,{passive:true});
  addEventListener('resize',scheduleFrame,{passive:true});
  addEventListener('load',scheduleFrame);
  reduceMotion.addEventListener('change', () => { photoAnimation?.cancel(); scheduleFrame(); });
  narrowScreen.addEventListener('change', scheduleFrame);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } });
    },{threshold:.08});
    $$('.reveal').forEach(element => observer.observe(element));
  }
  root.classList.add('motion-ready');
  renderFrame();
})();
