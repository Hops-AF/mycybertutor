/* Apply the console preference before the stylesheet paints. Game progress is separate. */
(() => {
  'use strict';
  const key = 'mycybertutor.soc-theme.v1';
  let theme = 'dark';
  try { if (localStorage.getItem(key) === 'light') theme = 'light'; } catch (_) {}
  function apply() {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0d141a' : '#f4f5ee');
    const button = document.getElementById('soc-theme-toggle');
    if (button) {
      const next = theme === 'dark' ? 'light' : 'dark';
      button.setAttribute('aria-label', `Switch to ${next} mode`);
      button.title = `Switch to ${next} mode`;
      button.querySelector('span').textContent = next === 'light' ? 'Light mode' : 'Dark mode';
    }
  }
  apply();
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    const button = document.getElementById('soc-theme-toggle');
    if (!button) return;
    button.hidden = false;
    button.addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, theme); } catch (_) {}
      apply();
      const status = document.getElementById('soc-announcement');
      if (status) status.textContent = `${theme === 'dark' ? 'Dark' : 'Light'} mode enabled.`;
    });
  }, {once:true});
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    theme = event.newValue === 'light' ? 'light' : 'dark';
    apply();
  });
})();
