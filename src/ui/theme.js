(() => {
 const key = 'buffon-theme-v1';
 const system = window.matchMedia('(prefers-color-scheme: dark)');
 let preference;
 try { preference = localStorage.getItem(key); } catch {}
 if (preference !== 'light' && preference !== 'dark') preference = 'system';
 function apply() {
  const dark = preference === 'system' ? system.matches : preference === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111c18' : '#f7f5ee');
  const selector = document.getElementById('themeSelect');
  if (selector) selector.value = preference;
 }
 apply();
 system.addEventListener('change', apply);
 document.addEventListener('DOMContentLoaded', () => {
  apply();
  document.getElementById('themeSelect').addEventListener('change', (event) => {
   preference = event.target.value;
   try { localStorage.setItem(key, preference); } catch {}
   apply();
  });
 });
})();
