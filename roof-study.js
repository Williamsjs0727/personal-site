(() => {
  const last = 24;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const study of document.querySelectorAll('[data-roof-study]')) {
    const strip = study.querySelector('.roof-sequence');
    const poster = study.querySelector('.roof-poster');
    const controls = study.querySelector('.roof-controls');
    const range = study.querySelector('.roof-range');
    const stops = [...controls.querySelectorAll('[data-roof-stop]')];
    const projectLink = document.querySelector('.roof-link');
    const requested = new URLSearchParams(location.search).get('roof');
    if (requested && /^\d{1,2}$/.test(requested) && Number(requested) <= last) range.value = requested;
    let ready = false;
    let failed = false;
    let animation = 0;

    function paint(value) {
      value = Math.max(0, Math.min(last, Math.round(value)));
      range.value = String(value);
      if (projectLink) {
        projectLink.dataset.localLink = 'domie.html?roof=' + value + '#folding-study';
        const url = new URL(projectLink.href);
        url.searchParams.set('roof', value);
        projectLink.href = url.href;
      }
      const back = document.querySelector('[data-case="domie"] .case-back');
      if (back && !document.body.classList.contains('in-gallery')) {
        back.dataset.localLink = './?roof=' + value + '#work';
        const target = new URL(back.href);
        target.searchParams.set('roof', value);
        back.href = target.href;
      }
      study.dispatchEvent(new CustomEvent('roof:paint', {detail:value / last}));
      const zh = document.documentElement.lang === 'zh';
      const percent = Math.round(value / last * 100);
      range.setAttribute('aria-valuetext', zh ? '顶棚已展开 ' + percent + '%' : percent + '% extended');
      range.style.setProperty('--roof-progress', percent + '%');
      stops.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.roofStop) === value)));
      if (ready) {
        const column = value % 5;
        const row = Math.floor(value / 5);
        strip.style.transform = 'translate(' + (-column * 20) + '%, ' + (-row * 20) + '%)';
      } else {
        const next = 'assets/domie-roof-' + (value < last / 2 ? 'folded' : 'extended') + '.webp';
        if (poster.getAttribute('src') !== next) poster.src = next;
      }
    }

    function loadFrames() {
      if (!strip.hasAttribute('src')) strip.src = strip.dataset.src;
    }

    strip.addEventListener('load', () => {
      ready = true;
      paint(Number(range.value));
      strip.hidden = false;
    });
    strip.addEventListener('error', () => {
      failed = true;
      range.step = String(last);
      paint(Number(range.value) < last / 2 ? 0 : last);
    });

    function stopMotion() {
      cancelAnimationFrame(animation);
      animation = 0;
    }

    function moveTo(end) {
      stopMotion();
      loadFrames();
      if (reduced.matches || !ready || failed) {
        paint(end);
        return;
      }
      const start = Number(range.value);
      const time = performance.now();
      function step(now) {
        const progress = Math.min(1, (now - time) / 280);
        paint(start + (end - start) * (1 - Math.pow(1 - progress, 2)));
        if (progress < 1) animation = requestAnimationFrame(step);
      }
      animation = requestAnimationFrame(step);
    }

    for (const button of stops) button.addEventListener('click', () => moveTo(Number(button.dataset.roofStop)));
    range.addEventListener('pointerdown', stopMotion);
    range.addEventListener('input', () => {
      stopMotion();
      loadFrames();
      paint(Number(range.value));
    });
    study.addEventListener('focusin', loadFrames);
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        loadFrames();
        observer.disconnect();
      }
    });
    observer.observe(study);
    document.addEventListener('field-notes:language', () => paint(Number(range.value)));
    reduced.addEventListener('change', stopMotion);
    paint(Number(range.value));
    controls.hidden = false;
  }
})();
