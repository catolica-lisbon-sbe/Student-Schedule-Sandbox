/*
 * Light / dark theme, shared by both pages.
 * Loaded in <head> so the page is drawn in the right colours straight away.
 * Default = the device's setting; the header button (or the D key) saves the student's own choice
 * in localStorage (studio-theme = 'light' | 'dark', shared with the Studio tools).
 */
(function () {
  // The Studio tools' shared key (design system ThemeToggle), so the choice follows the student
  // across the tools on this site; the older Sandbox key is still read once.
  const KEY = 'studio-theme';
  const OLD_KEY = 'scheduleSandbox.theme';
  const root = document.documentElement;
  const system = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  // Lucide "moon" and "sun" (ISC licence): outline icons, 2px strokes.
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  const MOON = ICON + '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  const SUN = ICON + '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';

  function saved() {
    try { return localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY); } catch (e) { return null; }
  }

  function chosen() {
    const s = saved();
    if (s === 'light' || s === 'dark') return s;
    return system && system.matches ? 'dark' : 'light';
  }

  // The button shows the theme it switches to (design system ThemeToggle): a moon in light, a sun in dark.
  function updateButton(turn) {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    const dark = root.dataset.theme === 'dark';
    btn.innerHTML = dark ? SUN : MOON;
    btn.title = dark ? 'Light theme (D)' : 'Dark theme (D)';
    btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    if (turn) btn.firstChild.classList.add('turn-in');
  }

  function apply(theme, turn) {
    root.dataset.theme = theme;
    updateButton(turn);
  }

  function toggle() {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch (e) { /* private mode: still switches */ }
    apply(next, true);
  }

  apply(chosen());

  // Follow the device while the student hasn't picked a theme.
  if (system && system.addEventListener) {
    system.addEventListener('change', () => { if (!saved()) apply(chosen()); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    updateButton();
    btn.addEventListener('click', toggle);
    // The D key switches the theme anywhere outside a text field.
    document.addEventListener('keydown', e => {
      if (e.key !== 'd' && e.key !== 'D') return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      toggle();
    });
  });
})();
