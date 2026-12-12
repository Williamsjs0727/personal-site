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

  const stage = select('.cover-stage');
  const scenes = [...document.querySelectorAll('input[name="cover-scene"]')];
  const plates = scenes.map(input => document.getElementById(input.getAttribute('aria-controls')));
  const reel = stage.closest('.cover-reel');
  const model = select('.room-object');
  const coast = select('.room-coast');
  const query = new URLSearchParams(location.search);
  const precise = matchMedia('(hover:hover) and (pointer:fine)');
  const opts = {duration:230,easing:'cubic-bezier(.2,.7,.2,1)'};
  reel.classList.add('track-ready');

  function markScene(index) {
    scenes[index].checked = true;
    plates.forEach((plate, i) => { plate.inert = i !== index; });
  }
  function highlight(control) {
    for (const option of control.parentNode.children) {
      option.setAttribute('aria-pressed',String(option === control));
    }
  }
  function reveal(el) {
    if (motion.matches || !el.animate) return;
    el.getAnimations().forEach(animation => animation.cancel());
    el.animate([{opacity:.45, translate:'0 5px'}, {opacity:1, translate:'0 0'}],opts);
  }
  const track = createGalleryTrack(stage, markScene);
  const selectedIndex = () => Math.max(0,scenes.findIndex(input => input.checked));
  let transition;
  function selectScene(index, origin) {
    transition?.skipTransition();
    if (track.index === index) return;
    if (motion.matches || !origin || !document.startViewTransition) {
      track.show(index);
      if (!motion.matches && !origin) reveal(plates[index]);
      return;
    }
    // The photo opens from the actual aperture, even in a short or narrow window.
    const bounds = stage.getBoundingClientRect();
    const from = origin.getBoundingClientRect();
    const rect = [from.top-bounds.top,bounds.right-from.right,bounds.bottom-from.bottom,from.left-bounds.left];
    root.style.setProperty('--origin',rect.map(n=>Math.max(0,n)+'px').join(' '));
    root.classList.add('opening-window');
    const active = document.startViewTransition(()=>track.show(index));
    transition = active;
    active.finished.finally(()=>{
      if (transition !== active) return;
      transition = null;
      root.classList.remove('opening-window');
    });
  }
  scenes.forEach((input,i) => input.addEventListener('change',()=>{
    if (input.checked) selectScene(i);
  }));
  for (const [hotspot, index] of [[model,1],[coast,3]]) {
    hotspot.addEventListener('click',event=>{
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      selectScene(index,hotspot);
      if (!event.detail) scenes[index].focus({preventScroll:true});
    });
  }
  select('.identity').addEventListener('click',()=>selectScene(0));
  reel.addEventListener('keydown',event=>{
    if (event.key==='Escape' && track.index) {
      selectScene(0);
      scenes[0].focus({preventScroll:true});
    }
  });
  addEventListener('pageshow',()=>track.show(selectedIndex()));
  const requestedScene = scenes.findIndex(scene=>scene.id==='reel-'+query.get('scene'));
  track.show(requestedScene < 0 ? selectedIndex() : requestedScene);

  const portrait = select('.plate-person');
  let pending = 0;
  function resetDepth() {
    cancelAnimationFrame(pending);
    portrait.style.removeProperty('--near-x');
    portrait.style.removeProperty('--near-y');
    portrait.style.removeProperty('--glint');
  }
  portrait.addEventListener('pointermove',event=>{
    if (!precise.matches || motion.matches || event.pointerType !== 'mouse') return;
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(()=>{
      const box = portrait.getBoundingClientRect();
      const x = (event.clientX - box.left)/box.width - .5;
      const y = (event.clientY - box.top)/box.height - .5;
      portrait.style.setProperty('--near-x', (x*14).toFixed(1)+'px');
      portrait.style.setProperty('--near-y', (y*7).toFixed(1)+'px');
      portrait.style.setProperty('--glint', ((x+.5)*100).toFixed(1)+'%');
    });
  },{passive:true});
  portrait.addEventListener('pointerleave',resetDepth);
  motion.addEventListener('change',()=>{
    resetDepth();
    if (motion.matches) transition?.skipTransition();
  });

  const shore = select('.shore-photo');
  const notes = [...document.querySelectorAll('.coast-text p')];
  let view = 0;
  // Always crop from the original photograph, independently of the screen's aspect ratio.
  function focusCoast() {
    const w = shore.clientWidth, h = shore.clientHeight;
    const fit = Math.max(w/2400,h/1351);
    const fullWidth = 2400*fit, fullHeight = 1351*fit;
    const small = w<=760;
    const [x,y,zoom] = [[.54,.54,1],[.78,.355,small?1.65:2.05],[.525,.722,small?2:2.62]][view];
    const targetX = (small ? .5 : .61)*w;
    const targetY = (small ? .35 : .48)*h;
    const dx = targetX-w*.5-(x-.5)*fullWidth*zoom;
    const dy = targetY-h*.5-(y-.5)*fullHeight*zoom;
    const limit = (v,l)=>Math.min(l,Math.max(-l,v));
    const tx = limit(dx,(fullWidth*zoom-w)*.5);
    const ty = limit(dy,(fullHeight*zoom-h)*.5);
    shore.style.transform = 'translate('+tx+'px,'+ty+'px) scale('+zoom+')';
  }
  new ResizeObserver(focusCoast).observe(shore);
  for (const button of document.querySelectorAll('[data-coast]')) {
    button.addEventListener('click',()=>{
      highlight(button);
      view = Number(button.dataset.coast);
      notes.forEach((item,i)=>{item.hidden=i!==view;});
      focusCoast();
      reveal(notes[view]);
    });
  }
  select('.coast-options').hidden = false;

  const selected = select('.selected-work');
  const allProjects = select('.work-index');
  const extra = select('.more-picks');
  const options = [...document.querySelectorAll('[data-edit]')];
  function edit(choice, animate = true) {
    const option = options.find(button=>button.dataset.edit===choice);
    highlight(option);
    selected.hidden = choice==='all';
    allProjects.hidden = !selected.hidden;
    select('#work-title > span:first-child').hidden = selected.hidden;
    select('#work-title > span:last-child').hidden = !selected.hidden;
    extra.hidden = choice!=='three';
    if (animate) {
      history.replaceState({...history.state, reading:choice}, '');
      reveal(selected.hidden ? allProjects : selected);
    }
    queueHighlight();
  }
  for (const button of options) button.addEventListener('click',()=>edit(button.dataset.edit));
  select('.edit-choices').hidden = false;
  document.querySelectorAll('[data-open-answer]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      edit('one', false);
      const player = select('[data-answer-player]');
      player.scrollIntoView({block:'start', behavior:'instant'});
      player.dispatchEvent(new Event('answer:play'));
    });
  });
  select('[data-archive]').addEventListener('click',()=>{
    edit('all');
    options[2].focus({preventScroll:true});
    select('#work').scrollIntoView({behavior:'instant'});
  });
  select('[data-turn]').hidden = select('#model-orbit').hidden;
  select('[data-turn]').addEventListener('click',()=>{
    const orbit = select('#model-orbit');
    if (!orbit.hidden) orbit.checked = true;
    selectScene(1);
    scenes[1].focus({preventScroll:true});
    select('#top').scrollIntoView({behavior:'instant'});
  });
  const crops = {laptop:[458,615,298,283],rain:[961,700,218,187],bottle:[1344,614,205,167]};
  const drawing = select('.drawing > img');
  const crop = select('.crop');
  const detailImage = crop.querySelector('img');
  const captions = [...document.querySelectorAll('.study-notes p')];
  const parts = [...document.querySelectorAll('[data-part]')];
  for (const [i,button] of parts.entries()) {
    button.addEventListener('click',()=>{
      highlight(button);
      const box = crops[button.dataset.part];
      crop.hidden = !box;
      drawing.hidden = Boolean(box);
      captions.forEach((el,n)=>{el.hidden = i!==n;});
      if (box) {
        const [x,y,w,h]=box;
        crop.style.aspectRatio = w+'/'+h;
        crop.style.width = (w/h>1.15 ? 57 : 51)+'%';
        detailImage.style.width = (1600/w*100)+'%';
        detailImage.style.left = (-100*x/w)+'%';
        detailImage.style.top = (-100*y/h)+'%';
      }
      reveal(box ? crop : drawing);
      reveal(captions[i]);
    });
  }
  select('.detail-choices').hidden = false;

  const nav = Array.from(document.querySelectorAll('.main-nav a[href^="#"]'));
  const sections = nav.map(link => select(link.getAttribute('href')));
  let framePending = false;
  function highlightSection() {
    framePending = false;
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
  const reading = location.hash === '#answer' ? 'one' : history.state?.reading || query.get('edit');
  edit(options.some(btn=>btn.dataset.edit===reading) ? reading : 'three',false);
  highlightSection();
})();
