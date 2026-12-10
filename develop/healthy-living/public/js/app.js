/* ============================================================
   ЗДОРОВО ЖИТЬ — калькулятор, трекер и мелочи.
   Никаких зависимостей, сетевых запросов и сохранения на сервер.
   ============================================================ */

(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  let toastTimer = 0;
  let navScrimTimer = 0;

  /* ---------- тост ---------- */

  function showToast(text) {
    const toast = $('#toast');
    if (!toast) return;
    window.clearTimeout(toastTimer);
    toast.textContent = text;
    toast.classList.add('is-on');
    toastTimer = window.setTimeout(() => toast.classList.remove('is-on'), 3000);
  }

  /* ---------- навигация ---------- */

  function setupNav() {
    const burger = $('#burger');
    const nav = $('#nav');
    const scrim = $('#navScrim');
    if (!burger || !nav) return;

    const setOpen = (open) => {
      nav.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('nav-open', open);
      if (scrim) {
        window.clearTimeout(navScrimTimer);
        if (open) {
          scrim.hidden = false;
          requestAnimationFrame(() => scrim.classList.add('is-open'));
        } else {
          scrim.classList.remove('is-open');
          navScrimTimer = window.setTimeout(() => {
            scrim.hidden = true;
          }, 260);
        }
      }
    };

    burger.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    if (scrim) scrim.addEventListener('click', () => setOpen(false));
    $$('a', nav).forEach((link) => link.addEventListener('click', () => setOpen(false)));
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) setOpen(false);
    });
    window.matchMedia('(min-width: 901px)').addEventListener('change', (event) => {
      if (event.matches) setOpen(false);
    });
  }

  /* ---------- появление ---------- */

  function observeReveals() {
    const items = $$('.reveal:not(.is-in)');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px' },
    );
    items.forEach((el, index) => {
      el.style.transitionDelay = Math.min(index % 6, 5) * 45 + 'ms';
      observer.observe(el);
    });
  }

  /* ---------- калькулятор ---------- */

  function formatNumber(value) {
    return new Intl.NumberFormat('ru-RU').format(value);
  }

  function setBar(id, percent) {
    const bar = document.getElementById(id);
    if (bar) bar.style.width = Math.max(0, Math.min(100, percent)).toFixed(1) + '%';
  }

  function setupCalculator() {
    const form = $('#calcForm');
    if (!form) return;

    const error = $('#calcError');
    const outKcal = $('#outKcal');
    const outProtein = $('#outProtein');
    const outFat = $('#outFat');
    const outCarbs = $('#outCarbs');
    const outNote = $('#outNote');

    const resetOutput = () => {
      if (outKcal) outKcal.textContent = '—';
      if (outProtein) outProtein.textContent = '— г';
      if (outFat) outFat.textContent = '— г';
      if (outCarbs) outCarbs.textContent = '— г';
      setBar('barProtein', 0);
      setBar('barFat', 0);
      setBar('barCarbs', 0);
    };

    const calculate = () => {
      const sex = form.querySelector('input[name="sex"]:checked');
      const age = Number($('#calcAge').value);
      const height = Number($('#calcHeight').value);
      const weight = Number($('#calcWeight').value);
      const activity = Number($('#calcActivity').value);
      const goal = $('#calcGoal').value;

      const errors = [];
      if (!sex) errors.push('пол');
      if (!(age >= 14 && age <= 90)) errors.push('возраст 14–90');
      if (!(height >= 120 && height <= 220)) errors.push('рост 120–220 см');
      if (!(weight >= 35 && weight <= 200)) errors.push('вес 35–200 кг');
      if (!(activity >= 1.2 && activity <= 1.8)) errors.push('активность');

      if (errors.length) {
        resetOutput();
        if (error) error.textContent = 'Проверьте: ' + errors.join(', ') + '.';
        if (outNote) outNote.textContent = 'Нужны корректные данные, чтобы посчитать.';
        return;
      }
      if (error) error.textContent = '';

      const bmr = 10 * weight + 6.25 * height - 5 * age + (sex.value === 'male' ? 5 : -161);
      let kcal = bmr * activity;
      if (goal === 'lose') kcal *= 0.85;
      else if (goal === 'gain') kcal *= 1.1;
      kcal = Math.round(kcal / 10) * 10;

      const protein = Math.round(weight * 1.8);
      const fat = Math.round(weight * 0.9);
      const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));

      const proteinKcal = protein * 4;
      const fatKcal = fat * 9;
      const carbKcal = carbs * 4;
      const total = Math.max(1, proteinKcal + fatKcal + carbKcal);

      if (outKcal) outKcal.textContent = formatNumber(kcal);
      if (outProtein) outProtein.textContent = protein + ' г';
      if (outFat) outFat.textContent = fat + ' г';
      if (outCarbs) outCarbs.textContent = carbs + ' г';
      setBar('barProtein', (proteinKcal / total) * 100);
      setBar('barFat', (fatKcal / total) * 100);
      setBar('barCarbs', (carbKcal / total) * 100);

      const goalText = goal === 'lose' ? 'дефицит 15%' : goal === 'gain' ? 'профицит 10%' : 'поддержание';
      if (outNote) {
        outNote.textContent =
          'Белок 1.8 г/кг, жиры 0.9 г/кг, углеводы — остаток. Режим: ' + goalText +
          '. Это ориентир, а не медицинская рекомендация.';
      }
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      calculate();
    });

    calculate();
  }

  /* ---------- трекер привычек ---------- */

  const HABITS = [
    { id: 'sleep', label: 'Сон 7+' },
    { id: 'steps', label: 'Шаги 8k' },
    { id: 'protein', label: 'Белок' },
    { id: 'alcohol', label: 'Без алкоголя' },
  ];
  const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const STORAGE_KEY = 'zdorovo-zhit-habits-v1';

  function loadHabitState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveHabitState(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* приватный режим — просто живём без сохранения */
    }
  }

  function setupHabits() {
    const grid = $('#habitTracker');
    if (!grid) return;

    const progress = $('#habitProgress');
    const bar = $('#habitBar');
    const reset = $('#habitReset');
    let state = loadHabitState();

    grid.innerHTML =
      '<div class="tracker__day"></div>' +
      DAYS.map((day) => '<div class="tracker__day">' + day + '</div>').join('') +
      HABITS.map(
        (habit) =>
          '<div class="tracker__habit">' + habit.label + '</div>' +
          DAYS.map(
            (day, index) =>
              '<button class="habit-toggle" type="button" data-habit="' + habit.id + '" data-day="' + index +
              '" aria-label="' + habit.label + ', ' + day + '" aria-pressed="false"></button>',
          ).join(''),
      ).join('');

    const sync = () => {
      let done = 0;
      $$('.habit-toggle', grid).forEach((button) => {
        const key = button.dataset.habit + ':' + button.dataset.day;
        const active = !!state[key];
        button.setAttribute('aria-pressed', String(active));
        button.textContent = active ? '✓' : '';
        if (active) done += 1;
      });
      const total = HABITS.length * DAYS.length;
      if (progress) progress.textContent = done + ' / ' + total;
      if (bar) bar.style.width = ((done / total) * 100).toFixed(1) + '%';
    };

    grid.addEventListener('click', (event) => {
      const button = event.target.closest('.habit-toggle');
      if (!button) return;
      const key = button.dataset.habit + ':' + button.dataset.day;
      state[key] = !state[key];
      saveHabitState(state);
      sync();
    });

    if (reset) {
      reset.addEventListener('click', () => {
        state = {};
        saveHabitState(state);
        sync();
        showToast('Трекер очищен. Начни заново — без чувства вины.');
      });
    }

    sync();
  }

  /* ---------- заглушки ссылок на приложения ---------- */

  function setupAppLinks() {
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-app]');
      if (!button) return;
      showToast('Демо: ссылка на ' + button.dataset.app + ' появится позже.');
    });
  }

  /* ---------- старт ---------- */

  function boot() {
    setupNav();
    setupCalculator();
    setupHabits();
    setupAppLinks();
    observeReveals();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
