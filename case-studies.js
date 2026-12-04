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
