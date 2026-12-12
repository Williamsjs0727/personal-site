(() => {
  const viewer = document.querySelector('[data-walkthrough]');
  if (!viewer) return;

  const controls = viewer.querySelector('.flow-controls');
  const buttons = [...controls.querySelectorAll('button[aria-controls]')];
  const frames = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));

  function showFrame(index) {
    frames.forEach((frame, i) => {
      frame.hidden = i !== index;
      buttons[i].setAttribute('aria-pressed', String(i === index));
    });
  }

  buttons.forEach((button, index) => button.addEventListener('click', () => showFrame(index)));
  showFrame(0);
  controls.hidden = false;
})();

(() => {
  const trial = document.querySelector('[data-dining-trial]');
  if (!trial) return;
  const steps = [...trial.querySelectorAll('[data-dining-step]')];
  const cuisines = [...trial.querySelectorAll('.dining-cuisines input')];
  const cards = [...trial.querySelectorAll('[data-cuisine]')];
  const firstChoice = trial.querySelector('[name="dining-count"][value="1"]');
  const resultTitle = document.getElementById('dining-result');

  function updateResult() {
    const count = Number(trial.querySelector('[name="dining-count"]:checked').value);
    const selected = cuisines.filter(input => input.checked).map(input => input.value);
    const matches = cards.filter(card => !selected.length || selected.includes(card.dataset.cuisine));
    const singleExample = trial.querySelector('[data-single-example]');
    const shown = count === 1 && matches.includes(singleExample) ? [singleExample] : matches.slice(0, count);
    for (const card of cards) card.hidden = !shown.includes(card);
    const zh = document.documentElement.lang === 'zh';
    resultTitle.textContent = zh ? '今晚的选择 · ' + shown.length + ' 家'
      : shown.length === 1 ? 'Your table for tonight.' : 'Your shortlist of ' + shown.length + '.';
  }

  function show(step, focus = true) {
    if (step === 'result') updateResult();
    for (const panel of steps) {
      panel.hidden = panel.dataset.diningStep !== step;
      if (focus && !panel.hidden) panel.querySelector('h3').focus();
    }
  }

  for (const button of trial.querySelectorAll('[data-dining-go]')) {
    button.addEventListener('click', () => show(button.dataset.diningGo));
  }
  trial.querySelector('[data-dining-restart]').addEventListener('click', () => {
    firstChoice.checked = true;
    for (const input of cuisines) input.checked = false;
    show('quantity');
  });
  document.addEventListener('field-notes:language', () => {
    if (!resultTitle.closest('[data-dining-step]').hidden) updateResult();
  });
  const count = new URLSearchParams(location.search).get('choices');
  if (location.hash === '#dining-demo' && (count === '1' || count === '3')) {
    trial.querySelector('[name="dining-count"][value="' + count + '"]').checked = true;
    show('cuisines', false);
  }
  trial.hidden = false;
})();
