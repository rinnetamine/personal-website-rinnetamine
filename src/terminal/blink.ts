const wait = 30_000;
const unit = 300;
/** Units on, off, on, off... */
const beat = [3, 1, 3, 1, 3, 3, 3, 1, 1, 1, 3, 7];
const round = beat.reduce((a, b) => a + b);

/** Whether the cursor is lit, this many milliseconds after it started. */
export function isLit(ms: number) {
  let left = (ms / unit) % round;
  return beat.findIndex((n) => (left -= n) < 0) % 2 === 0;
}

/** When nobody touches the page for a while, the cursor blinks in its own rhythm until a key, click or tap. */
export function watchIdle() {
  let timer = 0;
  let frame = 0;
  const cursors = () => document.querySelectorAll('.cursor');
  const start = () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = performance.now();
    const show = () => {
      const lit = isLit(performance.now() - from);
      cursors().forEach((c) => { c.classList.toggle('lit', lit); c.classList.toggle('dark', !lit); });
      frame = requestAnimationFrame(show);
    };
    show();
  };
  const reset = () => {
    clearTimeout(timer);
    timer = window.setTimeout(start, wait);
  };
  const touch = () => {
    cancelAnimationFrame(frame);
    if (frame) cursors().forEach((c) => c.classList.remove('lit', 'dark'));
    frame = 0;
    reset();
  };
  const move = () => { if (!frame) reset(); };
  const options = { capture: true, passive: true };
  for (const name of ['keydown', 'pointerdown', 'input']) addEventListener(name, touch, options);
  for (const name of ['pointermove', 'wheel', 'scroll', 'touchmove']) addEventListener(name, move, options);
  reset();
  return () => {
    touch();
    clearTimeout(timer);
    for (const name of ['keydown', 'pointerdown', 'input']) removeEventListener(name, touch, options);
    for (const name of ['pointermove', 'wheel', 'scroll', 'touchmove']) removeEventListener(name, move, options);
  };
}
