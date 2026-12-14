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

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const menu = document.querySelector('[data-menu-toggle]');
const nav = document.querySelector('#site-nav');

if (menu && nav) {
  root.dataset.navEnhanced = '';
  menu.hidden = false;
  function closeMenu() {
    nav.classList.remove('is-open');
    menu.setAttribute('aria-expanded', 'false');
  }
  menu.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    menu.setAttribute('aria-expanded', String(open));
  });
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      closeMenu();
      menu.focus();
    }
  });
}

const navTargets = [...document.querySelectorAll('#site-nav a')].flatMap((link) => {
  const url = new URL(link.href);
  if (url.pathname !== location.pathname || !url.hash) return [];
  const section = document.getElementById(url.hash.slice(1));
  return section ? [{ link, section }] : [];
});
let scrollQueued = false;
let activeNav;
function updateScroll() {
  scrollQueued = false;
  const range = root.scrollHeight - innerHeight;
  root.style.setProperty('--read-progress', range > 0 ? scrollY / range : 0);
  let current = navTargets[0];
  for (const target of [...navTargets].sort((a, b) => a.section.offsetTop - b.section.offsetTop)) {
    if (target.section.getBoundingClientRect().top <= 150) current = target;
  }
  if (current !== activeNav) {
    activeNav?.link.removeAttribute('aria-current');
    current?.link.setAttribute('aria-current', 'location');
    activeNav = current;
  }
}
function requestScrollUpdate() {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(updateScroll);
}
updateScroll();
window.addEventListener('scroll', requestScrollUpdate, { passive: true });
window.addEventListener('resize', requestScrollUpdate);

if ('IntersectionObserver' in window) {
  if (!motion.matches) {
    const reveal = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove('is-pending');
        observer.unobserve(entry.target);
      }
    });
    document.querySelectorAll('.project-card, .venture-card, .section > .wrap > h2').forEach((item) => {
      item.classList.add('reveal', 'is-pending');
      reveal.observe(item);
    });
    const counters = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const counter = entry.target;
        observer.unobserve(counter);
        const target = Number(counter.dataset.count);
        const began = performance.now();
        function frame(now) {
          const progress = Math.min((now - began) / 650, 1);
          counter.textContent = motion.matches ? target : Math.round(target * (1 - (1 - progress) ** 3));
          if (progress < 1 && !motion.matches) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }
    });
    document.querySelectorAll('[data-count]').forEach((item) => {
      item.setAttribute('aria-label', item.textContent);
      counters.observe(item);
    });
  }

  const globe = document.querySelector('[data-globe]');
  if (globe) {
    const reporter = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      reporter.disconnect();
      import(new URL(globe.dataset.module, document.baseURI)).then(({ setupGlobe }) => {
        return setupGlobe(globe, motion);
      }).catch(() => {
        // The inline illustration and the campus descriptions remain available.
      });
    }, { rootMargin: '160px' });
    reporter.observe(globe);
  }
}

const gallery = document.querySelectorAll('a[data-gallery]');
if (gallery.length && typeof HTMLDialogElement !== 'undefined') {
  const dialog = document.createElement('dialog');
  dialog.className = 'gallery-dialog';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = root.lang === 'fr' ? 'Fermer' : 'Close';
  close.addEventListener('click', () => dialog.close());
  const picture = document.createElement('img');
  dialog.append(close, picture);
  document.body.append(dialog);
  gallery.forEach((link) => link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    picture.src = link.href;
    picture.alt = link.querySelector('img').alt;
    dialog.setAttribute('aria-label', picture.alt);
    dialog.showModal();
  }));
}

if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.querySelectorAll('.project-card, .portrait-panel').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      if (motion.matches) return;
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - .5;
      const y = (event.clientY - bounds.top) / bounds.height - .5;
      card.style.transform = `perspective(900px) rotateX(${-y * 2}deg) rotateY(${x * 2}deg)`;
    }, { passive: true });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });
}
