(() => {
  'use strict';
  const diagram = document.getElementById('ai-stack');
  if (!diagram) return;
  const find = selector => diagram.querySelector(selector);
  const layers = [...diagram.querySelectorAll('[data-layer]')];
  const notes = [...diagram.querySelectorAll('[data-frame]')];
  const action = find('.stack-play');
  const pulse = find('.stack-pulse');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // The facility supports the whole exchange. Only request/response hops get a pulse.
  const sequence = [3, 0, 1, 2, 4, 5];
  let step = -1;
  let timer;
  let playing = false;
  let selected;
  let animation;
  const zh = () => document.documentElement.lang === 'zh';
  const plane = layer => find('[data-plane="'+layer+'"]');
  const y = layer => 94 + (4 - Number(layer)) * 104;

  function controls() {
    const end = step === sequence.length-1;
    const labels = zh() ? ['演示一次推理','暂停演示','继续演示','重新演示'] :
      ['Play the sequence','Pause','Resume','Replay'];
    action.querySelector('span').textContent = labels[playing ? 1 : step < 0 ? 0 : end ? 3 : 2];
    action.querySelector('path').setAttribute('d', playing ? 'M3 2h4v12H3zM9 2h4v12H9z' : 'M3 1v14l11-7Z');
    find('.stack-position').textContent = step < 0 ? '' : '0'+(step+1)+' / 06';
    find('.stack-progress').style.setProperty('--fraction',(step+1)/sequence.length*100+'%');
  }
  function show(index) {
    const layer = notes[index].dataset.frame;
    for (const button of layers) {
      const active = layer === button.dataset.layer;
      button.setAttribute('aria-pressed',String(active));
      plane(button.dataset.layer).classList.toggle('active',active);
    }
    notes.forEach(note=>note.classList.toggle('active',note===notes[index]));
    animation?.cancel();
    if (step>1 && !motion.matches && pulse.animate) {
      const x = Number(layer)<Number(selected) ? 327 : 57;
      animation = pulse.animate([
        { transform:'translate('+x+'px,'+y(selected)+'px)', opacity:0 },
        { opacity:1, offset:.18 }, { opacity:1, offset:.82 },
        { transform:'translate('+x+'px,'+y(layer)+'px)', opacity:0 }
      ], {duration:1050,easing:'ease-in-out'});
    }
    selected = layer;
    controls();
  }
  function pause() {
    clearTimeout(timer);
    playing = false;
    animation?.cancel();
    controls();
  }
  function advance() {
    step++;
    playing = step < sequence.length-1;
    show(sequence[step]);
    if (playing) timer = setTimeout(advance,4200);
  }
  action.addEventListener('click',()=>{
    if (playing) { pause(); return; }
    if (step===sequence.length-1) step=-1;
    advance();
  });
  for (const button of layers) {
    const id = button.dataset.layer;
    button.addEventListener('click',()=>{
      pause();
      step = -1;
      show(notes.findIndex(note=>note.dataset.frame===id));
    });
    button.addEventListener('pointerenter',event=>{
      if (event.pointerType==='mouse') plane(id).classList.add('hovering');
    });
    button.addEventListener('pointerleave',()=>plane(id).classList.remove('hovering'));
  }
  document.addEventListener('field-notes:language',controls);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) pause(); });
  window.addEventListener('pagehide',pause);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{
      if (!entry.isIntersecting && playing) pause();
    }).observe(diagram);
  }
  notes.forEach(note=>{ note.hidden=false; });
  show(0);
  diagram.classList.add('ready');
  find('.stack-actions').hidden=false;
})();
