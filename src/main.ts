import './styles/main.css';
import { startApp } from './app';
import { applyTheme, getStoredTheme } from './utils/theme';

applyTheme(getStoredTheme());

// A file dropped outside a drop area would make the browser open it and leave
// the app. Prevent that; drop areas handle their own events.
for (const type of ['dragover', 'drop'] as const) {
  window.addEventListener(type, (event) => {
    if (!(event.target instanceof Element && event.target.closest('.dropzone'))) event.preventDefault();
  });
}

// The skip link must not change the hash (that would trigger the router).
document.querySelector('.skip-link')?.addEventListener('click', (event) => {
  event.preventDefault();
  document.getElementById('main')?.focus();
});

const root = document.getElementById('app');
if (root) startApp(root);
