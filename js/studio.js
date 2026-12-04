/*
 * "Brought to you by >_ Automation Studio" at the foot of the student pages
 * (design system StudioCredit). When the line scrolls into view the >_ mark rises in and the
 * name resolves like a terminal (1200ms, a new flicker every 65ms), once; hovering the name
 * scrambles it again. Under reduced motion the line simply appears.
 */
(function () {
  const credit = document.querySelector('.studio-credit');
  if (!credit) return;
  const name = credit.querySelector('[data-scramble]');
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ>_/';
  const text = name ? name.textContent : '';
  let timer = null;

  // Screen readers keep the real name; the flickering copy is hidden from them.
  if (name) {
    name.textContent = '';
    const real = document.createElement('span');
    real.className = 'sr-only';
    real.textContent = text;
    const shown = document.createElement('span');
    shown.setAttribute('aria-hidden', 'true');
    shown.textContent = text;
    name.append(real, shown);
  }

  function scramble() {
    if (!name || reduced) return;
    const shown = name.lastChild;
    const start = performance.now();
    clearInterval(timer);
    timer = setInterval(() => {
      const done = Math.min(1, (performance.now() - start) / 1200);
      const fixed = Math.floor(done * text.length);
      shown.textContent = [...text].map((ch, i) =>
        i < fixed || ch === ' ' ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join('');
      if (done >= 1) { clearInterval(timer); shown.textContent = text; }
    }, 65);
  }

  if (reduced || !('IntersectionObserver' in window)) { credit.classList.add('is-in'); return; }
  const seen = new IntersectionObserver(items => {
    if (!items.some(i => i.isIntersecting)) return;
    seen.disconnect();
    credit.classList.add('is-in');
    scramble();
  });
  seen.observe(credit);
  if (name) name.addEventListener('mouseenter', scramble);
})();
