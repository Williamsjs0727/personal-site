/* Native scrolling supplies touch tracking, trackpad inertia and pinch zoom. */
window.createGalleryTrack = function createGalleryTrack(element, onChange) {
  let index = 0;
  let width = element.clientWidth;
  let frame = 0;

  function show(next) {
    index = next;
    width = element.clientWidth;
    if (width) element.scrollTo({left: index * width, behavior: 'instant'});
    onChange(index);
  }

  function measure() {
    frame = 0;
    const nextWidth = element.clientWidth;
    if (!nextWidth || !element.children.length) return;
    if (nextWidth !== width) {
      show(index);
      return;
    }
    const nearest = Math.round(element.scrollLeft / width);
    const next = Math.max(0, Math.min(element.children.length - 1, nearest));
    if (index !== next) {
      index = next;
      onChange(index);
    }
  }

  function queueMeasure() {
    if (!frame) frame = requestAnimationFrame(measure);
  }

  element.addEventListener('scroll', queueMeasure, {passive: true});
  new ResizeObserver(queueMeasure).observe(element);
  return {show, get index() { return index; }};
};
