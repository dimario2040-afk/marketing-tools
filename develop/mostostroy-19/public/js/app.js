/* MOSTOSTROY 19 — demo case 08
   Language switch EN/RU, mobile navigation, form validation, toasts,
   project-reference prefill. No external requests, no storage beyond the
   language preference. */
'use strict';

(() => {
  const doc = document;
  const root = doc.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ----------------------------------------------------------------------
     Toast
     ---------------------------------------------------------------------- */

  const toastEl = doc.getElementById('toast');
  let toastTimer = 0;

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 4200);
  }

  /* ----------------------------------------------------------------------
     Form status
     ---------------------------------------------------------------------- */

  function setStatus(text, ok) {
    const el = doc.getElementById('formStatus');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('is-ok', Boolean(ok));
  }

  /* ----------------------------------------------------------------------
     Language: English lives in the DOM, Russian in data-ru
     ---------------------------------------------------------------------- */

  const STORAGE_KEY = 'mostostroy19:lang';
  const entries = [];
  const placeholders = [];

  doc.querySelectorAll('[data-ru]').forEach((el) => {
    const ru = el.getAttribute('data-ru') || '';
    entries.push({
      el,
      en: el.innerHTML,
      ru,
      /* Buttons and links keep their arrow outside the translated string. */
      tail: ru.includes('<span') ? '' : (el.querySelector(':scope > span:last-child')?.outerHTML || ''),
    });
  });

  doc.querySelectorAll('[data-ru-placeholder]').forEach((el) => {
    placeholders.push({ el, en: el.getAttribute('placeholder') || '' });
  });

  const titleEl = doc.querySelector('title');
  const descEl = doc.querySelector('meta[name="description"]');
  const meta = {
    enTitle: titleEl ? titleEl.textContent : '',
    ruTitle: root.getAttribute('data-ru-title') || '',
    enDesc: descEl ? descEl.getAttribute('content') || '' : '',
    ruDesc: root.getAttribute('data-ru-description') || '',
  };

  const langButtons = Array.from(doc.querySelectorAll('.lang button[data-lang]'));
  const nav = doc.getElementById('nav');
  const burger = doc.getElementById('burger');
  const langGroup = doc.querySelector('.lang');
  const brandHome = doc.querySelector('.top .brand');

  const labels = {
    en: { nav: 'Main navigation', menu: 'Menu', lang: 'Language', home: 'MOSTOSTROY 19 — home' },
    ru: { nav: 'Основная навигация', menu: 'Меню', lang: 'Язык', home: 'МОСТОСТРОЙ-19 — на главную' },
  };

  const messages = {
    profile: {
      en: 'The PDF profile is not available in this demo.',
      ru: 'PDF-профиль недоступен в этом демо.',
    },
    sent: {
      en: 'Request checked. This demo does not send or store data.',
      ru: 'Запрос проверен. Демо не отправляет и не сохраняет данные.',
    },
    fix: {
      en: 'Check the highlighted fields.',
      ru: 'Проверьте выделенные поля.',
    },
  };

  let lang = 'en';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'ru' || saved === 'en') lang = saved;
  } catch (error) {
    /* localStorage can be unavailable; English stays the default. */
  }

  function t(key) {
    const message = messages[key];
    return message ? message[lang] || message.en : '';
  }

  function applyLang(next, persist) {
    lang = next === 'ru' ? 'ru' : 'en';
    const ru = lang === 'ru';
    root.lang = lang;

    if (titleEl) titleEl.textContent = ru ? meta.ruTitle : meta.enTitle;
    if (descEl) descEl.setAttribute('content', ru ? meta.ruDesc : meta.enDesc);

    entries.forEach(({ el, en, ru: ruHtml, tail }) => {
      el.innerHTML = ru ? ruHtml + tail : en;
    });

    placeholders.forEach(({ el, en }) => {
      el.setAttribute('placeholder', ru ? el.getAttribute('data-ru-placeholder') || '' : en);
    });

    langButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    });

    if (nav) nav.setAttribute('aria-label', labels[lang].nav);
    if (burger) burger.setAttribute('aria-label', labels[lang].menu);
    if (langGroup) langGroup.setAttribute('aria-label', labels[lang].lang);
    if (brandHome) brandHome.setAttribute('aria-label', labels[lang].home);

    setStatus('', false);

    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY, lang);
      } catch (error) {
        /* Ignore unavailable storage. */
      }
    }
  }

  langButtons.forEach((button) => {
    button.addEventListener('click', () => applyLang(button.dataset.lang, true));
  });

  applyLang(lang, false);

  /* ----------------------------------------------------------------------
     Mobile navigation
     ---------------------------------------------------------------------- */

  const scrim = doc.getElementById('navScrim');

  function setMenu(open) {
    if (!nav || !burger) return;
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    if (scrim) scrim.hidden = !open;
    doc.body.classList.toggle('nav-open', open);
  }

  if (burger && nav) {
    burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  }
  if (scrim) scrim.addEventListener('click', () => setMenu(false));
  if (nav) nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));

  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setMenu(false);
  });

  const desktopQuery = window.matchMedia('(min-width: 1181px)');
  const onDesktop = (event) => {
    if (event.matches) setMenu(false);
  };
  if (typeof desktopQuery.addEventListener === 'function') {
    desktopQuery.addEventListener('change', onDesktop);
  } else if (typeof desktopQuery.addListener === 'function') {
    desktopQuery.addListener(onDesktop);
  }

  /* ----------------------------------------------------------------------
     Contact form: client-side validation only
     ---------------------------------------------------------------------- */

  const form = doc.getElementById('contactForm');
  const projectType = doc.getElementById('projectType');
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function fieldBox(control) {
    return control.closest('.field') || control.closest('.check');
  }

  function clearInvalid(control) {
    const box = fieldBox(control);
    if (box) box.classList.remove('is-invalid');
    control.removeAttribute('aria-invalid');
  }

  function validateForm() {
    if (!form) return true;
    const controls = Array.from(form.querySelectorAll('input, select, textarea'));
    let firstInvalid = null;

    controls.forEach((control) => {
      const box = fieldBox(control);
      let valid = true;

      if (control.type === 'checkbox') {
        valid = control.checked;
      } else if (control.hasAttribute('required') && !control.value.trim()) {
        valid = false;
      } else if (control.type === 'email' && control.value.trim() && !emailPattern.test(control.value.trim())) {
        valid = false;
      }

      if (box) box.classList.toggle('is-invalid', !valid);
      if (valid) {
        control.removeAttribute('aria-invalid');
      } else {
        control.setAttribute('aria-invalid', 'true');
        if (!firstInvalid) firstInvalid = control;
      }
    });

    if (firstInvalid) {
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  if (form) {
    const controls = Array.from(form.querySelectorAll('input, select, textarea'));
    controls.forEach((control) => {
      control.addEventListener('input', () => clearInvalid(control));
      control.addEventListener('change', () => clearInvalid(control));
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!validateForm()) {
        setStatus(t('fix'), false);
        return;
      }
      setStatus(t('sent'), true);
      toast(t('sent'));
      form.reset();
      controls.forEach(clearInvalid);
    });
  }

  /* ----------------------------------------------------------------------
     Profile button (no file in the demo)
     ---------------------------------------------------------------------- */

  const profileBtn = doc.getElementById('profileBtn');
  if (profileBtn) {
    profileBtn.addEventListener('click', () => toast(t('profile')));
  }

  /* ----------------------------------------------------------------------
     Project links prefill the reference request
     ---------------------------------------------------------------------- */

  const projectNames = {
    'Narmada River Crossing': {
      en: 'Narmada River Crossing',
      ru: 'Мост через Нармаду',
    },
    'Al Reem Metro Link': {
      en: 'Al Reem Metro Link',
      ru: 'Метро-линия Al Reem',
    },
    'Thanlwin River Bridge': {
      en: 'Thanlwin River Bridge',
      ru: 'Мост через Танлвин',
    },
  };

  doc.querySelectorAll('a[data-project]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (!form) return;

      event.preventDefault();
      setMenu(false);

      const project = link.dataset.project || '';
      const localized = projectNames[project] ? projectNames[project][lang] : project;
      const type = link.dataset.type || '';

      if (projectType) {
        const exists = Array.from(projectType.options).some((option) => option.value === type);
        if (exists) projectType.value = type;
      }

      const message = form.querySelector('textarea[name="message"]');
      if (message) {
        message.value =
          lang === 'ru'
            ? `Запрос референс-листа: ${localized}. Пришлите пакет предквалификации и контакты заказчика (после NDA).`
            : `Reference request: ${localized}. Please send the pre-qualification pack and client contacts (after NDA).`;
      }

      controlsClearInvalid();

      const contact = doc.getElementById('contact');
      if (contact) {
        contact.scrollIntoView({
          behavior: reduceMotion.matches ? 'auto' : 'smooth',
          block: 'start',
        });
      }

      toast(
        lang === 'ru'
          ? `Проект «${localized}» добавлен в запрос.`
          : `Project “${localized}” added to the request.`,
      );
    });
  });

  function controlsClearInvalid() {
    if (!form) return;
    form.querySelectorAll('input, select, textarea').forEach(clearInvalid);
    setStatus('', false);
  }

  /* ----------------------------------------------------------------------
     Header shadow
     ---------------------------------------------------------------------- */

  const header = doc.getElementById('top');
  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
