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

const form = document.querySelector('[data-contact]');
form?.addEventListener('submit', (event) => {
  event.preventDefault();
  const values = new FormData(form);
  const subject = encodeURIComponent(String(values.get('subject')));
  const body = encodeURIComponent(
    [values.get('message'), '', values.get('name'), values.get('email')].join('\r\n')
  );
  window.location.href = `mailto:zourkaleinih@gmail.com?subject=${subject}&body=${body}`;
});

const repos = document.querySelector('[data-repos]');
if (repos) {
  fetch('https://api.github.com/users/hadiza998/repos?sort=pushed&per_page=20', {
    signal: AbortSignal.timeout(5000),
  }).then((response) => {
    if (!response.ok) return [];
    return response.json();
  }).then((repositories) => {
    for (const repo of repositories.filter((item) =>
      !item.fork && !item.archived && !item.private && item.name !== 'My-Portfolio'
      && /^[A-Za-z0-9_.-]+$/.test(item.name)
    ).slice(0, 4)) {
      const link = document.createElement('a');
      link.href = `https://github.com/hadiza998/${repo.name}`;
      link.textContent = repo.name;
      const entry = document.createElement('li');
      entry.append(link);
      repos.append(entry);
    }
  }).catch(() => {
    // The portfolio repository and profile links are available offline.
  });
}
