const root = document.documentElement;
const theme = document.querySelector('[data-theme-toggle]');
const preference = window.matchMedia('(prefers-color-scheme: dark)');

function storedTheme() {
  try {
    return localStorage.getItem('portfolio-theme');
  } catch {
    return null;
  }
}

function setTheme(value) {
  root.dataset.theme = value;
  theme.setAttribute('aria-pressed', String(value === 'dark'));
}

setTheme(storedTheme() || (preference.matches ? 'dark' : 'light'));
theme.hidden = false;
theme.addEventListener('click', () => {
  const value = root.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(value);
  try {
    localStorage.setItem('portfolio-theme', value);
  } catch {
    // The current page still supports theme changes without storage.
  }
});
preference.addEventListener('change', ({ matches }) => {
  if (!storedTheme()) setTheme(matches ? 'dark' : 'light');
});
