/* ============================================================
   ТИХИЙ ДВОР — рендер страницы из content/site.json.

   Фото лежат локально в public/img (Wikimedia Commons, лицензии
   в content/photo-credits.json). Коллекции animals / residents /
   donations / faq / why / review один в один ложатся на модели CMS.
   Формы и донаты — демо.
   ============================================================ */

(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const esc = (value) =>
    String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const money = (value) => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value == null ? '' : value;
  };
  const setKicker = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '<span class="kicker__dot"></span>' + esc(value);
  };
  const setBtn = (id, label) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = esc(label) + ' <span class="btn__arrow">→</span>';
  };
  const setImg = (id, src, alt) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (src) el.src = src;
    if (alt) el.alt = alt;
  };

  let DATA = null;
  let currentFilter = 'all';
  let modalReturnFocus = null;
  let toastTimer = 0;
  let navScrimTimer = 0;

  /* ------------------------------------------------------------
     рендер
     ------------------------------------------------------------ */

  function render(data) {
    const { site, hero, stats, story, why, quote, animals, zoo, tea, donations, visit, review, faq, contacts, footer } = data;

    // hero
    setKicker('heroKicker', hero.kicker);
    const title = $('#hero-title');
    if (title) title.innerHTML = esc(hero.title) + ' <em>' + esc(hero.titleAccent) + '</em>';
    setText('heroLead', hero.lead);
    setText('heroBadge', hero.badge);
    setText('heroCredit', hero.photoCredit);
    setImg('heroPhoto', hero.photo, hero.photoAlt);
    setBtn('heroPrimary', hero.primary);
    setBtn('heroSecondary', hero.secondary);
    const heroStats = $('#heroStats');
    if (heroStats) {
      heroStats.innerHTML = stats.slice(0, 3)
        .map(
          (item) =>
            '<div class="hero__stat"><b>' + esc(item.value) + '</b><span>' + esc(item.label) + '</span></div>',
        )
        .join('');
    }

    // why
    setKicker('whyKicker', why.kicker);
    setText('why-title', why.title);
    setText('whyLead', why.lead);
    const whyGrid = $('#whyGrid');
    if (whyGrid) {
      whyGrid.innerHTML = why.items
        .map(
          (item) =>
            '<article class="why__card reveal">' +
            '<figure class="why__media"><img src="' + esc(item.photo) + '" alt="' + esc(item.photoAlt) + '" loading="lazy" decoding="async"></figure>' +
            '<h3 class="why__title">' + esc(item.title) + '</h3>' +
            '<p class="why__text">' + esc(item.text) + '</p>' +
            '</article>',
        )
        .join('');
    }
    const whyActions = $('#whyActions');
    if (whyActions) {
      whyActions.innerHTML =
        '<a class="btn" href="#animals">' + esc(why.primary) + ' <span class="btn__arrow">→</span></a>' +
        '<a class="btn" href="#visit">' + esc(why.secondary) + ' <span class="btn__arrow">→</span></a>';
    }

    // quote
    setText('quoteText', '«' + quote.text + '»');
    setText('quoteAuthor', quote.author);

    // story
    setKicker('storyKicker', story.kicker);
    setText('story-title', story.title);
    setText('storySignature', story.signature);
    setImg('storyPhoto', story.photo, story.photoAlt);
    const storyText = $('#storyText');
    if (storyText) storyText.innerHTML = story.paragraphs.map((p) => '<p>' + esc(p) + '</p>').join('');
    const timeline = $('#timeline');
    if (timeline) {
      timeline.innerHTML = story.timeline
        .map(
          (item) =>
            '<li><div class="timeline__year">' + esc(item.year) + '</div><p class="timeline__text">' + esc(item.text) + '</p></li>',
        )
        .join('');
    }

    // animals
    setKicker('animalsKicker', animals.kicker);
    setText('animals-title', animals.title);
    setText('animalsLead', animals.lead);
    setText('animalsNote', animals.note);
    renderFilters(animals.filters);
    renderAnimals(animals.items);

    // zoo
    setKicker('zooKicker', zoo.kicker);
    setText('zoo-title', zoo.title);
    setText('zooLead', zoo.lead);
    setText('zooPrice', zoo.price);
    setText('zooDuration', zoo.duration);
    setText('zooSlots', zoo.slots);
    setText('zooPriceShort', zoo.priceShort);
    setText('zooNote', zoo.note);
    setImg('zooPhoto', zoo.photo, zoo.photoAlt);
    const rules = $('#zooRules');
    if (rules) rules.innerHTML = zoo.rules.map((rule) => '<li>' + esc(rule) + '</li>').join('');
    const residents = $('#residents');
    if (residents) {
      residents.innerHTML = zoo.residents
        .map(
          (r) =>
            '<div class="resident reveal">' +
            '<img class="resident__photo" src="' + esc(r.photo) + '" alt="' + esc(r.photoAlt) + '" loading="lazy" decoding="async" style="object-position:' + esc(r.photoPosition || 'center') + '">' +
            '<div class="resident__name">' + esc(r.name) + '</div>' +
            '<div class="resident__meta">' + esc(r.species) + ' · ' + esc(r.age) + '</div>' +
            '<div class="resident__tagline">' + esc(r.tagline) + '</div>' +
            '</div>',
        )
        .join('');
    }

    // tea
    setKicker('teaKicker', tea.kicker);
    setText('tea-title', tea.title);
    setText('teaLead', tea.lead);
    setText('teaPrice', tea.price);
    setText('teaDuration', tea.duration);
    setText('teaSlots', tea.slots);
    setText('teaCapacity', tea.capacity);
    setText('teaPriceShort', tea.priceShort);
    setText('teaNote', tea.note);
    setText('teaFormTitle', tea.formTitle);
    setText('teaFormLead', tea.formLead);
    setImg('teaPhoto', tea.photo, tea.photoAlt);
    const includes = $('#teaIncludes');
    if (includes) includes.innerHTML = tea.includes.map((item) => '<li>' + esc(item) + '</li>').join('');

    // help
    setKicker('helpKicker', donations.kicker);
    setText('help-title', donations.title);
    setText('helpLead', donations.lead);
    setText('helpNote', donations.note);
    setText('progressMonth', donations.progress.month);
    setText('progressNote', donations.progress.note);
    setText('progressCollected', money(donations.progress.collected));
    setText('progressGoal', money(donations.progress.goal));
    const progressBar = $('.progress__bar');
    if (progressBar) {
      const pct = Math.max(0, Math.min(100, (donations.progress.collected / donations.progress.goal) * 100));
      progressBar.setAttribute('aria-label', 'Собрано ' + money(donations.progress.collected) + ' из ' + money(donations.progress.goal));
      requestAnimationFrame(() => {
        const fill = $('#progressFill');
        if (fill) fill.style.width = pct.toFixed(1) + '%';
      });
    }
    renderTiers(donations);
    setImg('mascotPhoto', donations.mascotPhoto, donations.mascotPhotoAlt);
    setText('mascotName', donations.mascot);
    setText('mascotCaption', donations.caption);

    // visit
    setKicker('visitKicker', visit.kicker);
    setText('visit-title', visit.title);
    setText('visitLead', visit.lead);
    setText('visitNote', visit.note);
    const purpose = $('#visitPurpose');
    if (purpose) {
      purpose.innerHTML = visit.purposes.map((p) => '<option value="' + esc(p) + '">' + esc(p) + '</option>').join('');
    }
    const animalSelect = $('#visitAnimal');
    if (animalSelect) {
      animalSelect.innerHTML =
        '<option value="">Пока не выбрал</option>' +
        animals.items.map((a) => '<option value="' + esc(a.id) + '">' + esc(a.name) + ' — ' + esc(a.species) + '</option>').join('');
    }

    // review
    setKicker('reviewKicker', review.kicker);
    setText('review-title', review.title);
    setText('reviewStars', '★'.repeat(review.rating || 5));
    const stars = $('#reviewStars');
    if (stars) stars.setAttribute('aria-label', (review.rating || 5) + ' из 5');
    setText('reviewText', '«' + review.text + '»');
    setText('reviewAuthor', review.author);
    setText('reviewPlace', review.city + ' · ' + review.date);
    setImg('reviewPhoto', review.photo, review.photoAlt);

    // faq
    setKicker('faqKicker', faq.kicker);
    setText('faq-title', faq.title);
    const faqList = $('#faqList');
    if (faqList) {
      faqList.innerHTML = faq.items
        .map((item) => '<details><summary>' + esc(item.q) + '</summary><p>' + esc(item.a) + '</p></details>')
        .join('');
    }

    // contacts
    setKicker('contactsKicker', contacts.kicker);
    setText('contacts-title', contacts.title);
    setText('contactAddress', site.address);
    setText('contactHours', site.hours + ' · ' + site.closed);
    setText('contactRoute', contacts.route);
    setText('contactsNote', contacts.note);
    const links = $('#contactLinks');
    if (links) {
      links.innerHTML =
        '<a class="link-btn" href="tel:' + esc(site.phone.replace(/[^\d+]/g, '')) + '">Позвонить <span>→</span></a>' +
        '<a class="link-btn" href="mailto:' + esc(site.email) + '">Написать <span>→</span></a>' +
        '<button class="link-btn" type="button" data-demo-link="telegram">Телеграм ' + esc(site.telegram) + ' <span>→</span></button>';
    }

    // footer
    setImg('footPhoto', footer.photo, footer.photoAlt);
    setText('footDisclaimer', footer.disclaimer);
    setText('footCredits', footer.credits);
    const creditsLink = $('#footCreditsLink');
    if (creditsLink) {
      creditsLink.href = footer.creditsUrl;
      creditsLink.textContent = footer.creditsLabel;
    }

    $$('.reveal').forEach((el) => el.classList.remove('is-in'));
    observeReveals();
  }

  function renderFilters(filters) {
    const box = $('#animalFilters');
    if (!box) return;
    box.innerHTML = filters
      .map(
        (f) =>
          '<button class="filter' + (f.id === 'all' ? ' is-active' : '') + '" type="button" data-filter="' + esc(f.id) + '">' + esc(f.label) + '</button>',
      )
      .join('');

    box.addEventListener('click', (event) => {
      const button = event.target.closest('[data-filter]');
      if (!button) return;
      currentFilter = button.dataset.filter;
      $$('.filter', box).forEach((btn) => btn.classList.toggle('is-active', btn === button));
      $$('.animal').forEach((card) => {
        const kind = card.dataset.kind;
        const show =
          currentFilter === 'all' ||
          kind === currentFilter ||
          (currentFilter === 'other' && kind !== 'cat' && kind !== 'dog');
        card.hidden = !show;
      });
    });
  }

  function renderAnimals(items) {
    const grid = $('#animalGrid');
    if (!grid) return;
    grid.innerHTML = items
      .map(
        (a) =>
          '<button class="animal reveal" type="button" data-animal="' + esc(a.id) + '" data-kind="' + esc(a.kind) + '" aria-label="Подробнее о ' + esc(a.name) + '">' +
          '<span class="animal__media">' +
          '<span class="animal__status">Ищет дом</span>' +
          '<img src="' + esc(a.photo) + '" alt="' + esc(a.photoAlt) + '" loading="lazy" decoding="async" style="object-position:' + esc(a.photoPosition || 'center') + '">' +
          '</span>' +
          '<span class="animal__body">' +
          '<span class="animal__meta"><span>' + esc(a.species) + '</span><span>' + esc(a.age) + '</span></span>' +
          '<span class="animal__name">' + esc(a.name) + '</span>' +
          '<span class="animal__tagline">' + esc(a.tagline) + '</span>' +
          '<span class="animal__character">' + esc(a.character) + '</span>' +
          '<span class="traits">' + a.traits.map((t) => '<span>' + esc(t) + '</span>').join('') + '</span>' +
          '</span>' +
          '<span class="animal__cta">Познакомиться</span>' +
          '</button>',
      )
      .join('');
  }

  function renderTiers(donations) {
    const box = $('#donationTiers');
    if (!box) return;
    box.innerHTML = donations.tiers
      .map(
        (tier) =>
          '<button class="tier reveal" type="button" data-donate="' + tier.amount + '">' +
          '<span class="tier__amount">' + money(tier.amount) + '</span>' +
          '<span class="tier__title">' + esc(tier.title) + '</span>' +
          '<span class="tier__note">' + esc(tier.note) + '</span>' +
          '<span class="tier__tag">' + esc(tier.tag) + '</span>' +
          '</button>',
      )
      .join('');
  }

  /* ------------------------------------------------------------
     модалки
     ------------------------------------------------------------ */

  function openModal(html) {
    const modal = $('#modal');
    const body = $('#modalBody');
    if (!modal || !body) return;
    modalReturnFocus = modal.hidden ? document.activeElement : modalReturnFocus;
    body.innerHTML = html;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    const close = $('.modal__close', modal);
    if (close) close.focus();
  }

  function closeModal() {
    const modal = $('#modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') modalReturnFocus.focus();
  }

  function openAnimal(id) {
    if (!DATA) return;
    const animal = DATA.animals.items.find((a) => a.id === id);
    if (!animal) return;
    openModal(
      '<div class="animal-modal">' +
        '<div class="animal-modal__top">' +
        '<img class="animal-modal__photo" src="' + esc(animal.photo) + '" alt="' + esc(animal.photoAlt) + '">' +
        '<div><div class="animal-modal__name">' + esc(animal.name) + '</div>' +
        '<div class="animal-modal__meta">' + esc(animal.species) + ' · ' + esc(animal.age) + ' · ' + esc(animal.sex) + '</div>' +
        '<div class="animal-modal__tagline">' + esc(animal.tagline) + '</div></div></div>' +
        '<p>' + esc(animal.character) + '</p><p>' + esc(animal.story) + '</p>' +
        '<div class="traits">' + animal.traits.map((t) => '<span>' + esc(t) + '</span>').join('') + '</div>' +
        '<p class="animal-modal__needs"><strong>Кому подойдёт:</strong> ' + esc(animal.needs) + '</p>' +
        '<div class="animal-modal__actions">' +
        '<button class="btn btn--solid" type="button" data-meet="' + esc(animal.id) + '">Записаться <span class="btn__arrow">→</span></button>' +
        '<button class="btn btn--line" type="button" data-donate="700">Помочь кормом <span class="btn__arrow">→</span></button>' +
        '</div></div>',
    );
  }

  function openDonate(preset) {
    if (!DATA) return;
    const amounts = [300, 700, 1500, 3000];
    let amount = Number(preset) || 700;
    let monthly = false;

    openModal(
      '<div class="donate-modal">' +
        '<div class="donate-modal__title">Помочь «Тихому двору»</div>' +
        '<p class="donate-modal__note">Корм, сено, вакцины и внезапные анализы. Любая сумма уходит по назначению.</p>' +
        '<div class="donate-modal__amounts">' +
        amounts.map((value) => '<button class="donate-amount' + (value === amount ? ' is-active' : '') + '" type="button" data-amount="' + value + '">' + money(value) + '</button>').join('') +
        '</div>' +
        '<label class="donate-modal__custom"><span>Своя сумма, ₽</span><input type="number" min="50" step="50" placeholder="Например, 1000" id="donateCustom"></label>' +
        '<label class="check"><input type="checkbox" id="donateMonthly"><span>Помогать раз в месяц</span></label>' +
        '<div class="donate-modal__sum" id="donateSum">' + money(amount) + '</div>' +
        '<button class="btn btn--solid btn--wide" type="button" id="donateSubmit">' + esc(DATA.donations.cta) + ' <span class="btn__arrow">→</span></button>' +
        '<p class="donate-modal__note">' + esc(DATA.donations.note) + '</p>' +
        '</div>',
    );

    const modalBody = $('#modalBody');
    const panel = $('.donate-modal', modalBody);
    const sum = $('#donateSum', modalBody);
    const custom = $('#donateCustom', modalBody);
    const monthlyInput = $('#donateMonthly', modalBody);
    const submit = $('#donateSubmit', modalBody);

    const sync = () => {
      if (sum) sum.textContent = money(amount) + (monthly ? ' в месяц' : '');
    };

    if (panel) {
      panel.addEventListener('click', (event) => {
        const button = event.target.closest('[data-amount]');
        if (!button) return;
        amount = Number(button.dataset.amount);
        if (custom) custom.value = '';
        $$('.donate-amount', modalBody).forEach((btn) => btn.classList.toggle('is-active', btn === button));
        sync();
      });
    }

    if (custom) {
      custom.addEventListener('input', () => {
        const value = Number(custom.value);
        $$('.donate-amount', modalBody).forEach((btn) => btn.classList.remove('is-active'));
        if (Number.isFinite(value) && value > 0) amount = value;
        sync();
      });
    }

    if (monthlyInput) {
      monthlyInput.addEventListener('change', () => {
        monthly = monthlyInput.checked;
        sync();
      });
    }

    if (submit) {
      submit.addEventListener('click', () => {
        if (!Number.isFinite(amount) || amount < 50) {
          showToast('Введите сумму от 50 ₽');
          if (custom) custom.focus();
          return;
        }
        submit.textContent = 'Готово — это демо';
        submit.disabled = true;
        if (sum) sum.textContent = money(amount) + (monthly ? ' в месяц' : '') + ' · платёж не подключён';
        showToast('Спасибо! В демо-версии деньги не списываются.');
      });
    }
  }

  /* ------------------------------------------------------------
     формы
     ------------------------------------------------------------ */

  function todayISO() {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  function setupForm(form, successText) {
    if (!form) return;
    const status = $('[data-status]', form);
    const submit = $('button[type="submit"]', form);
    $$('input[type="date"]', form).forEach((input) => {
      input.min = todayISO();
    });

    const clearInvalid = (event) => {
      const field = event.target.closest('.field, .check');
      if (field) field.classList.remove('is-invalid');
    };
    form.addEventListener('input', clearInvalid);
    form.addEventListener('change', clearInvalid);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));

      const invalid = [];
      $$('[required]', form).forEach((input) => {
        if (input.type === 'checkbox') {
          if (!input.checked) invalid.push(input);
          return;
        }
        if (!String(input.value || '').trim()) {
          invalid.push(input);
          return;
        }
        if (input.type === 'tel') {
          const digits = input.value.replace(/\D/g, '');
          if (digits.length < 10) invalid.push(input);
        }
        if (input.type === 'number') {
          const value = Number(input.value);
          const min = Number(input.min || 0);
          const max = Number(input.max || 99);
          if (!Number.isFinite(value) || value < min || value > max) invalid.push(input);
        }
        if (input.type === 'date' && input.value < todayISO()) invalid.push(input);
      });

      if (invalid.length) {
        invalid.forEach((input) => {
          const field = input.closest('.field, .check');
          if (field) field.classList.add('is-invalid');
        });
        if (status) {
          status.textContent = 'Проверьте поля: имя, телефон, дата и согласие.';
          status.classList.add('is-error');
        }
        invalid[0].focus();
        return;
      }

      if (submit) submit.disabled = true;
      if (status) {
        status.classList.remove('is-error');
        status.textContent = 'Отправляем…';
      }

      window.setTimeout(() => {
        if (status) status.textContent = successText;
        if (submit) submit.disabled = false;
      }, 550);
    });
  }

  /* ------------------------------------------------------------
     интерфейс
     ------------------------------------------------------------ */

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
    window.matchMedia('(min-width: 861px)').addEventListener('change', (event) => {
      if (event.matches) setOpen(false);
    });
  }

  function setupModal() {
    const modal = $('#modal');
    if (!modal) return;
    modal.addEventListener('click', (event) => {
      if (event.target.closest('[data-close]')) closeModal();
    });
    document.addEventListener('keydown', (event) => {
      if (modal.hidden) return;
      if (event.key === 'Escape') {
        closeModal();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = $$('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])', modal).filter(
        (el) => !el.disabled && el.offsetParent !== null,
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    const body = $('#modalBody');
    if (body) {
      body.addEventListener('click', (event) => {
        const meet = event.target.closest('[data-meet]');
        if (meet) {
          const animal = DATA ? DATA.animals.items.find((a) => a.id === meet.dataset.meet) : null;
          closeModal();
          const select = $('#visitAnimal');
          const purpose = $('#visitPurpose');
          if (select) select.value = meet.dataset.meet;
          if (purpose) purpose.selectedIndex = 0;
          const form = $('#visitForm');
          const name = form ? $('input[name="name"]', form) : null;
          const visit = $('#visit');
          if (visit) visit.scrollIntoView({ behavior: 'smooth', block: 'start' });
          window.setTimeout(() => {
            if (name) name.focus({ preventScroll: true });
          }, 500);
          if (animal) showToast('Форма уже выбрала: ' + animal.name);
          return;
        }
        const donate = event.target.closest('[data-donate]');
        if (donate) openDonate(donate.dataset.donate);
      });
    }
  }

  function setupDonateButtons() {
    document.addEventListener('click', (event) => {
      const demoLink = event.target.closest('[data-demo-link]');
      if (demoLink) {
        showToast('Демо: телеграм приюта не подключён.');
        return;
      }
      const button = event.target.closest('[data-donate]');
      if (!button) return;
      if (button.closest('#modalBody')) return;
      if (button.closest('#donationTiers') || button.closest('.mascot')) {
        event.preventDefault();
        openDonate(button.dataset.donate);
      }
    });

    document.addEventListener('click', (event) => {
      const card = event.target.closest('[data-animal]');
      if (!card) return;
      openAnimal(card.dataset.animal);
    });
  }

  function showToast(text) {
    const toast = $('#toast');
    if (!toast) return;
    window.clearTimeout(toastTimer);
    toast.textContent = text;
    toast.classList.add('is-on');
    toastTimer = window.setTimeout(() => toast.classList.remove('is-on'), 2800);
  }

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

  /* ------------------------------------------------------------
     загрузка
     ------------------------------------------------------------ */

  async function boot() {
    setupNav();
    setupModal();
    setupDonateButtons();

    try {
      const response = await fetch('content/site.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      DATA = await response.json();
    } catch (err) {
      const lead = $('#heroLead');
      if (lead) lead.textContent = 'Не удалось загрузить данные приюта. Проверьте, что сервер запущен: npm start.';
      return;
    }

    render(DATA);

    setupForm($('#visitForm'), DATA.visit.success);
    setupForm($('#teaForm'), DATA.tea.success);

    $$('.section__head, .form, .progress, .review__card, .contacts__links, .contacts__map, .story__media, .zoo__media, .tea__media').forEach((el) =>
      el.classList.add('reveal'),
    );
    observeReveals();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
