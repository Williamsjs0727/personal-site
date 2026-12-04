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
  const photoDialog = $('.photo-dialog');
  const navLinks = $$('.main-nav a');
  const navSections = navLinks.map(link => $(link.getAttribute('href')));
  let dialogTrigger = null;
  document.addEventListener('field-notes:language', scheduleFrame);
  photoDialog.addEventListener('close', () => {
    if (!$('dialog[open]')) document.body.classList.remove('modal-open');
    dialogTrigger?.focus({preventScroll:true});
  });
  photoDialog.addEventListener('click', event => {
    if (event.target !== photoDialog) return;
    const rect = photoDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) photoDialog.close();
  });
  const mainPhoto = $('[data-main-photo]');
  const photoChoices = $$('[data-photo]');
  let activeChoice = photoChoices.find(choice => choice.getAttribute('aria-pressed') === 'true');
  let photoRequest = 0;
  let photoAnimation;
  function updatePhotoText() {
    const zh = root.lang === 'zh';
    const title = activeChoice.querySelector('span').textContent;
    const place = activeChoice.dataset[zh ? 'placeZh' : 'placeEn'];
    const description = activeChoice.dataset[zh ? 'descriptionZh' : 'descriptionEn'];
    mainPhoto.alt = description;
    $('[data-full-photo]').alt = description;
    $('[data-photo-title]').textContent = title;
    $('[data-photo-place]').textContent = place;
    $('[data-full-caption]').textContent = `${title} · ${place} — © Jingshan Shi`;
  }
  document.addEventListener('field-notes:language', updatePhotoText);
  updatePhotoText();
  photoChoices.forEach(button => button.addEventListener('click', async () => {
    const request = ++photoRequest;
    if (button === activeChoice) return;
    const source = `assets/photo-${button.dataset.photo}.webp`;
    const loaded = new Image();
    loaded.src = source;
    try { await loaded.decode(); } catch { return; }
    if (request !== photoRequest) return;
    activeChoice = button;
    mainPhoto.src = source;
    updatePhotoText();
    photoChoices.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    photoAnimation?.cancel();
    if (!reduceMotion.matches) photoAnimation = mainPhoto.animate([{opacity:.4, transform:'scale(1.018)'},{opacity:1, transform:'scale(1)'}],{duration:650,easing:'cubic-bezier(.2,.7,.2,1)'});
  }));
  $('.photo-expand').addEventListener('click', event => {
    dialogTrigger = event.currentTarget;
    $('[data-full-photo]').src = mainPhoto.src;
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
