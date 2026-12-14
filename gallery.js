(() => {
  'use strict';
  const root = document.documentElement;
  if (root.hasAttribute('data-photo-tour')) return;
  const find = selector => document.querySelector(selector);
  const frames = [...document.querySelectorAll('[data-gallery-photo]')];
  const filters = [...document.querySelectorAll('[data-gallery-filter]')];
  const dialog = find('.gallery-lightbox');
  const film = find('[data-gallery-film]');
  const closeButton = find('[data-gallery-close]');
  // A print opened from the home wall closes to that same wall. The
  // gallery's own filter / viewer history stays independent of this path.
  const entry = new URLSearchParams(location.search);
  const coast = entry.get('coast');
  const fromWall = /^(11|14|05)-[01]$/.test(coast);
  const backToWall = () => find('[data-return-wall]')?.href || './?coast=' + coast + '&offset=' + (Number(entry.get('offset')) || 0) + '&lang=' + root.lang + '#notes';
  const album = document.createElement('button');
  if (fromWall) {
    album.className = 'wall-album';
    album.type = 'button';
    dialog.append(album);
    const syncWall = () => {
      for (const a of document.querySelectorAll('a[href$="#notes"]')) {
        a.dataset.localLink = a.href = backToWall();
      }
      const label = find('.page-path a span');
      label.dataset.zh = '返回摄影展位';
      label.dataset.en = 'Back to photograph';
      label.textContent = label.dataset[root.lang];
      album.textContent = root.lang === 'zh' ? '浏览全部 18 幅' : 'All 18 photographs';
    };
    syncWall();
    document.addEventListener('field-notes:language',syncWall);
    album.addEventListener('click', () => requestClose(true));
  }
  let filter = 'all';
  let collection = [];
  let origin = null;
  let directEntry = false;
  let closing = false;
  const titleOf = frame => frame.dataset[root.lang === 'zh' ? 'titleZh' : 'titleEn'];
  const visibleFrames = () => frames.filter(frame => !frame.hidden);

  function updateLabels() {
    const count = visibleFrames().length;
    const zh = root.lang === 'zh';
    find('[data-gallery-status]').textContent = zh
      ? '展出 ' + count + ' 幅 / 共 ' + frames.length + ' 幅'
      : count + ' of ' + frames.length + ' photographs';
    for (const frame of frames) {
      frame.querySelector('button').setAttribute('aria-label', (zh ? '打开照片：' : 'Open photograph: ') + titleOf(frame));
    }
  }

  function setFilter(value) {
    filter = filters.some(button => button.dataset.galleryFilter === value) ? value : 'all';
    let first = true;
    for (const frame of frames) {
      frame.hidden = filter !== 'all' && frame.dataset.category !== filter;
      frame.classList.toggle('feature-frame', !frame.hidden && first && !frame.classList.contains('portrait-frame'));
      if (!frame.hidden) first = false;
    }
    for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.galleryFilter === filter));
    updateLabels();
  }

  function labelSlide(frame, slide) {
    slide.querySelector('img').alt = frame.querySelector('img').alt;
    slide.querySelector('.photo-title').textContent = titleOf(frame) + ' · © Jingshan Shi';
    const note = slide.querySelector('.photo-note');
    if (note) note.textContent = frame.querySelector('.frame-note').textContent;
  }

  function makeSlide(frame) {
    const slide = document.createElement('figure');
    slide.className = 'gallery-slide';
    const source = frame.querySelector('img');
    const img = document.createElement('img');
    img.width = Number(source.getAttribute('width'));
    img.height = Number(source.getAttribute('height'));
    img.decoding = 'async';
    img.draggable = false;
    const caption = document.createElement('figcaption');
    caption.className = 'lightbox-text';
    const title = document.createElement('p');
    title.className = 'photo-title';
    caption.append(title);
    if (frame.querySelector('.frame-note')) {
      const note = document.createElement('p');
      note.className = 'photo-note';
      caption.append(note);
    }
    slide.append(img, caption);
    labelSlide(frame, slide);
    return slide;
  }

  // A visitor starts the screening explicitly. Manual navigation, leaving
  // the tab or closing the room stops it. Each work receives a full interval.
  const projector = find('[data-projector]');
  const screening = find('[data-screening]');
  let playing = false;
  let reel = 0;
  function setPlayback(on) {
    clearTimeout(reel);
    playing = !!on && dialog.open && !document.hidden;
    const zh = root.lang === 'zh';
    projector.textContent = playing ? (zh ? '暂停放映' : 'Pause slideshow') : (zh ? '放映' : 'Play slideshow');
    projector.setAttribute('aria-pressed', String(playing));
    dialog.classList.toggle('projecting', playing);
    if (playing) {
      reel = setTimeout(() => {
        if (track.index === collection.length-1) setPlayback(false);
        else track.show(track.index+1);
      }, 6500);
    }
  }
  projector.addEventListener('click', () => {
    if (!playing && track.index === collection.length-1) track.show(0);
    setPlayback(!playing);
  });
  screening.addEventListener('click', () => {
    const frame = visibleFrames()[0];
    if (!frame) return;
    openFromIndex(frame);
    origin = screening;
    setPlayback(true);
    projector.focus({preventScroll:true});
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPlayback(false); });
  film.addEventListener('pointerdown', () => setPlayback(false));
  film.addEventListener('wheel', () => setPlayback(false),{passive:true});
  function renderPhoto(index) {
    const frame = collection[index];
    if (!dialog.open || !frame) return;
    for (let i = 0; i < collection.length; i += 1) {
      const slide = film.children[i];
      slide.setAttribute('aria-hidden', String(i !== index));
      const img = slide.firstElementChild;
      if (Math.abs(i - index) <= 1 && !img.hasAttribute('src')) img.src = collection[i].querySelector('img').src;
    }
    document.dispatchEvent(new CustomEvent('photography:print', {detail:frame.dataset.galleryPhoto}));
    if (playing) setPlayback(true);
    const filterButton = filters.find(button => button.dataset.galleryFilter === filter);
    find('[data-gallery-position]').textContent = filterButton.textContent + ' · ' + (index + 1) + ' / ' + collection.length;
    const url = new URL(location.href);
    if (url.searchParams.get('photo') !== frame.dataset.galleryPhoto) {
      url.searchParams.set('photo', frame.dataset.galleryPhoto);
      history.replaceState(history.state, '', url);
    }
  }

  const track = createGalleryTrack(film, renderPhoto);

  function openFrame(frame, direct = false) {
    album.hidden = !direct;
    if (!dialog.open) {
      collection = visibleFrames();
      const original = collection.find(item => item.dataset.galleryPhoto === history.state?.galleryOrigin);
      origin = (original || frame).querySelector('button');
      directEntry = direct;
      film.replaceChildren(...collection.map(makeSlide));
      dialog.showModal();
      document.body.classList.add('modal-open');
      closeButton.focus({preventScroll: true});
    }
    track.show(collection.indexOf(frame));
  }

  function requestClose(toAlbum = false) {
    if (!dialog.open || closing) return;
    setPlayback(false);
    if (fromWall && directEntry && toAlbum !== true) {
      closing = true;
      location.replace(backToWall());
    } else if (history.state?.galleryViewer) {
      closing = true;
      history.back();
    } else {
      const url = new URL(location.href);
      url.searchParams.delete('photo');
      if(toAlbum === true)url.hash='frames';
      history.replaceState(history.state, '', url);
      dialog.close();
    }
  }

  function restoreLocation() {
    closing = false;
    const url = new URL(location.href);
    const value = url.searchParams.get('filter');
    setFilter(value);
    if (value !== null && filter === 'all') {
      url.searchParams.delete('filter');
      history.replaceState(history.state, '', url);
    }
    const id = url.searchParams.get('photo');
    const frame = visibleFrames().find(item => item.dataset.galleryPhoto === id);
    if (frame) {
      openFrame(frame, !history.state?.galleryViewer);
    } else {
      if (dialog.open) dialog.close();
      if (id !== null) {
        url.searchParams.delete('photo');
        history.replaceState(history.state, '', url);
      }
    }
  }

  for (const button of filters) button.addEventListener('click', () => {
    setFilter(button.dataset.galleryFilter);
    const url = new URL(location.href);
    if (filter === 'all') url.searchParams.delete('filter');
    else url.searchParams.set('filter', filter);
    if (url.hash && document.getElementById(url.hash.slice(1))?.hidden) url.hash = '';
    history.replaceState(history.state, '', url);
  });

  function openFromIndex(frame) {
    const url = new URL(location.href);
    url.searchParams.set('photo', frame.dataset.galleryPhoto);
    history.pushState({...history.state, galleryViewer: true, galleryOrigin: frame.dataset.galleryPhoto}, '', url);
    openFrame(frame);
  }
  for (const frame of frames) frame.querySelector('button').addEventListener('click', () => openFromIndex(frame));

  function movePhoto(step) {
    setPlayback(false);
    track.show((track.index + step + collection.length) % collection.length);
  }
  find('[data-gallery-previous]').addEventListener('click', () => movePhoto(-1));
  find('[data-gallery-next]').addEventListener('click', () => movePhoto(1));
  closeButton.addEventListener('click', requestClose);
  dialog.addEventListener('cancel', event => { event.preventDefault(); requestClose(); });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    movePhoto(event.key === 'ArrowLeft' ? -1 : 1);
  });
  dialog.addEventListener('close', () => {
    setPlayback(false);
    closing = false;
    if (dialog.open) return;
    if (!find('dialog[open]')) document.body.classList.remove('modal-open');
    if (directEntry && origin) origin.scrollIntoView({block: 'center', behavior: 'instant'});
    origin?.focus({preventScroll: true});
    directEntry = false;
  });
  document.addEventListener('field-notes:language', () => {
    updateLabels();
    setPlayback(playing);
    if (dialog.open) {
      collection.forEach((frame, index) => labelSlide(frame, film.children[index]));
      renderPhoto(track.index);
    }
  });
  setPlayback(false);
  addEventListener('popstate', restoreLocation);
  restoreLocation();
})();
