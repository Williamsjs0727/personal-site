(() => {
  'use strict';
  const root = document.documentElement;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const frames = $$('[data-gallery-photo]');
  const filters = $$('[data-gallery-filter]');
  const dialog = $('.gallery-lightbox');
  const image = $('[data-gallery-image]');
  let activeFrame = null;
  let trigger = null;
  let filter = 'all';
  const visibleFrames = () => frames.filter(frame => !frame.hidden);
  const titleOf = frame => frame.dataset[root.lang === 'zh' ? 'titleZh' : 'titleEn'];
  function updateStatus() {
    const count = visibleFrames().length;
    $('[data-gallery-status]').textContent = root.lang === 'zh' ? `正在展出 ${count} 张照片 / 共 ${frames.length} 张` : `${count} photographs on view / ${frames.length} frames`;
    frames.forEach(frame => frame.querySelector('button').setAttribute('aria-label', `${root.lang === 'zh' ? '打开照片：' : 'Open photograph: '}${titleOf(frame)}`));
  }
  function setFilter(value) {
    filter = ['all','city','coast','detail'].includes(value) ? value : 'all';
    let visibleIndex = 0;
    frames.forEach(frame => {
      frame.hidden = filter !== 'all' && frame.dataset.category !== filter;
      frame.classList.toggle('feature-frame', !frame.hidden && visibleIndex++ === 0 && !frame.classList.contains('portrait-frame'));
    });
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.galleryFilter === filter)));
    const url = new URL(location.href);
    if (filter === 'all') url.searchParams.delete('filter');
    else url.searchParams.set('filter',filter);
    history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);
    updateStatus();
  }
  function renderPhoto() {
    if (!activeFrame) return;
    const source = activeFrame.querySelector('img');
    image.src = source.src;
    image.alt = source.alt;
    $('[data-gallery-caption]').textContent = `${titleOf(activeFrame)} · © Jingshan Shi`;
    const note = $('[data-gallery-note]');
    note.textContent = activeFrame.querySelector('.frame-note')?.textContent || '';
    note.hidden = !note.textContent;
    const available = visibleFrames();
    $('[data-gallery-position]').textContent = `${String(available.indexOf(activeFrame)+1).padStart(2,'0')} / ${String(available.length).padStart(2,'0')}`;
  }
  function movePhoto(direction) {
    const available = visibleFrames();
    if (!available.length) return;
    const index = available.indexOf(activeFrame);
    activeFrame = available[(index + direction + available.length) % available.length];
    renderPhoto();
  }
  filters.forEach(button => button.addEventListener('click', () => setFilter(button.dataset.galleryFilter)));
  frames.forEach(frame => frame.querySelector('button').addEventListener('click', event => {
    trigger = event.currentTarget;
    activeFrame = frame;
    renderPhoto();
    dialog.showModal();
    document.body.classList.add('modal-open');
    $('[data-gallery-close]').focus();
  }));
  $('[data-gallery-close]').addEventListener('click', () => dialog.close());
  $('[data-gallery-previous]').addEventListener('click', () => movePhoto(-1));
  $('[data-gallery-next]').addEventListener('click', () => movePhoto(1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); movePhoto(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); movePhoto(1); }
  });
  dialog.addEventListener('close', () => {
    if (!$('dialog[open]')) document.body.classList.remove('modal-open');
    trigger?.focus({preventScroll:true});
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  document.addEventListener('field-notes:language', () => { updateStatus(); renderPhoto(); });
  setFilter(new URLSearchParams(location.search).get('filter'));
})();
