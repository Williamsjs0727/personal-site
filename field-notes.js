(() => {
  'use strict';
  const root = document.documentElement;
  const select = selector => document.querySelector(selector);
  const photoWindow = select('.photo-window');
  const mainPhoto = select('[data-main-photo]');
  const photoChoices = Array.from(document.querySelectorAll('[data-photo]'));
  const zoomControls = select('.photo-zoom');
  const zoomChoices = Array.from(zoomControls.querySelectorAll('[data-zoom]'));
  const photoDialog = select('.photo-dialog');
  const expand = select('.photo-expand');
  const close = select('[data-close-photo]');
  const fullPhoto = select('[data-full-photo]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let activePhoto = photoChoices.find(button => button.getAttribute('aria-pressed') === 'true');
  let detail = false;
  let requestNumber = 0;
  let fade;

  function updatePhoto() {
    const zh = root.lang === 'zh';
    const data = activePhoto.dataset;
    const title = activePhoto.querySelector('span').textContent;
    const place = zh ? data.placeZh : data.placeEn;
    const description = zh ? data.descriptionZh : data.descriptionEn;
    mainPhoto.alt = description;
    fullPhoto.alt = description;
    select('[data-photo-title]').textContent = title;
    select('[data-photo-place]').textContent = place;
    select('[data-photo-note]').textContent = detail
      ? (zh ? data.detailZh : data.detailEn)
      : (zh ? data.noteZh : data.noteEn);
    select('[data-full-caption]').textContent = `${title} · ${place} — © Jingshan Shi`;
    photoWindow.style.setProperty('--photo-point', data.point);
    photoWindow.classList.toggle('is-detail', detail);
    for (const button of photoChoices) button.setAttribute('aria-pressed', String(button === activePhoto));
    for (const button of zoomChoices) button.setAttribute('aria-pressed', String(button.dataset.zoom === (detail ? '2' : '1')));
  }

  for (const button of photoChoices) {
    button.addEventListener('click', async () => {
      const request = ++requestNumber;
      if (activePhoto === button) {
        updatePhoto();
        return;
      }
      const source = `assets/photo-${button.dataset.photo}.webp`;
      const image = new Image();
      image.src = source;
      try {
        await image.decode();
      } catch {
        if (request === requestNumber) select('[data-photo-note]').textContent = root.lang === 'zh'
          ? '这张照片未能载入，请再次点选。' : 'This photograph could not load. Select it again to retry.';
        return;
      }
      if (request !== requestNumber) return;
      activePhoto = button;
      detail = false;
      fade?.cancel();
      mainPhoto.src = source;
      mainPhoto.width = image.naturalWidth;
      mainPhoto.height = image.naturalHeight;
      updatePhoto();
      if (!motion.matches) fade = mainPhoto.animate([{opacity: .65}, {opacity: 1}], {duration: 260});
    });
  }
  for (const button of zoomChoices) {
    button.addEventListener('click', () => {
      detail = button.dataset.zoom === '2';
      updatePhoto();
    });
  }
  zoomControls.hidden = false;
  select('.photo-choices').hidden = false;
  expand.hidden = false;
  document.addEventListener('field-notes:language', updatePhoto);
  motion.addEventListener('change', () => fade?.cancel());
  updatePhoto();

  expand.addEventListener('click', () => {
    fullPhoto.src = mainPhoto.src;
    photoDialog.showModal();
    document.body.classList.add('modal-open');
    close.focus();
  });
  close.addEventListener('click', () => photoDialog.close());
  photoDialog.addEventListener('click', event => {
    if (event.target !== photoDialog) return;
    const bounds = photoDialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) photoDialog.close();
  });
  photoDialog.addEventListener('close', () => {
    if (!select('dialog[open]')) document.body.classList.remove('modal-open');
    expand.focus({preventScroll: true});
  });

  const nav = Array.from(document.querySelectorAll('.main-nav a[href^="#"]'));
  const sections = nav.map(link => select(link.getAttribute('href')));
  const header = select('.masthead');
  const cover = select('.studio-cover');
  const themeColor = select('meta[name="theme-color"]');
  let framePending = false;
  function highlightSection() {
    framePending = false;
    const overCover = cover.getBoundingClientRect().bottom > header.offsetHeight;
    header.toggleAttribute('data-over-cover', overCover);
    themeColor.content = overCover ? '#090c15' : (root.dataset.theme === 'dark' ? '#141721' : '#f8f9fd');
    let current = -1;
    sections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= innerHeight * .42) current = index;
    });
    nav.forEach((link, index) => {
      if (index === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function queueHighlight() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(highlightSection);
  }
  addEventListener('scroll', queueHighlight, {passive: true});
  addEventListener('resize', queueHighlight);
  document.addEventListener('field-notes:language', queueHighlight);
  highlightSection();
})();
