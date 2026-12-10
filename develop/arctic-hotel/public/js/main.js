/* ============================================================
   «БЕРЕГ» — логика демо-кейса. Ноль зависимостей.
   Блоки: бургер-меню, reveal, маршруты (фото за курсором),
   drag-галерея с инерцией, сезоны (полярный день/ночь),
   форма (клиентский «проигрыш» заявки).
   ============================================================ */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var finePointer = window.matchMedia('(pointer: fine)').matches;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ----------------------------------------------------------
     0. Мобильное меню: бургер + esc/клик вне + закрытие по ссылке
     ---------------------------------------------------------- */
  (function burger() {
    var btn = $('[data-burger]');
    var nav = $('#site-nav');
    if (!btn || !nav) return;

    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!nav.classList.contains('is-open'));
    });

    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setOpen(false);
    });

    document.addEventListener('click', function (e) {
      if (!nav.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    });
  })();

  /* ----------------------------------------------------------
     1. Reveal on scroll
     ---------------------------------------------------------- */
  (function reveal() {
    var items = $$('[data-reveal]');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || reducedMotion) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
  })();

  /* ----------------------------------------------------------
     2. Маршруты: превью места в пустой середине строки
     ---------------------------------------------------------- */
  (function routesPreview() {
    var wrap = $('.routes');
    var floater = $('.routes__photo');
    var img = floater ? floater.querySelector('img') : null;
    var list = $('.routes__list');
    if (!wrap || !floater || !img || !list || !finePointer) return;

    var rows = $$('.route', list);

    // прелоад картинок, чтобы не мигало при первом наведении
    rows.forEach(function (row) {
      var src = row.getAttribute('data-photo');
      if (src) { var pre = new Image(); pre.src = src; }
    });

    function hide() {
      floater.classList.remove('is-on');
    }

    // Фото встаёт в промежуток между названием и подписью — там, где строка
    // пустая. Так превью ничего не перекрывает и не «плавает» под курсором.
    function show(row) {
      var src = row.getAttribute('data-photo');
      if (!src) { hide(); return; }

      var nameBox = row.querySelector('.route__name').getBoundingClientRect();
      var metaBox = row.querySelector('.route__meta').getBoundingClientRect();
      var rowBox = row.getBoundingClientRect();

      var gapStart = nameBox.right + 24;
      var gapEnd = metaBox.left - 24;
      var gap = gapEnd - gapStart;
      // на узких экранах промежутка нет — превью не показываем (там есть миниатюры в строке)
      if (gap < 150) { hide(); return; }

      var w = Math.min(340, gap);
      var h = w * 0.75;
      var pad = 16;

      var left = gapStart + gap / 2;
      var top = rowBox.top + rowBox.height / 2;
      top = Math.min(Math.max(top, h / 2 + pad), window.innerHeight - h / 2 - pad);
      left = Math.min(Math.max(left, w / 2 + pad), window.innerWidth - w / 2 - pad);

      floater.style.width = w + 'px';
      floater.style.left = left + 'px';
      floater.style.top = top + 'px';

      if (img.getAttribute('src') !== src) {
        img.setAttribute('src', src);
        img.setAttribute('alt', '');
      }
      floater.classList.add('is-on');
    }

    rows.forEach(function (row) {
      row.addEventListener('mouseenter', function () { show(row); });
    });

    list.addEventListener('mouseleave', hide);

    // при прокрутке колесом курсор стоит на месте, а строки уезжают —
    // без этого превью оставалось висеть над списком
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('blur', hide);
  })();

  /* ----------------------------------------------------------
     3. Галерея: drag мышью с инерцией (на таче — нативный скролл)
     ---------------------------------------------------------- */
  (function galleryDrag() {
    var viewport = $('[data-gallery]');
    if (!viewport || !finePointer) return;

    var dragging = false;
    var moved = false;
    var startX = 0;
    var startScroll = 0;
    var velocity = 0;
    var lastX = 0;
    var raf = null;

    function stopMomentum() {
      if (raf) { cancelAnimationFrame(raf); raf = null; }
    }

    function momentum() {
      viewport.scrollLeft += velocity;
      velocity *= 0.94;
      if (Math.abs(velocity) > 0.4) {
        raf = requestAnimationFrame(momentum);
      } else {
        raf = null;
      }
    }

    viewport.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startScroll = viewport.scrollLeft;
      lastX = e.clientX;
      velocity = 0;
      stopMomentum();
      viewport.classList.add('is-dragging');
    });

    // нативный drag картинки ломает «тяжёлую» ленту — глушим его
    viewport.addEventListener('dragstart', function (e) { e.preventDefault(); });

    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      velocity = e.clientX - lastX;
      lastX = e.clientX;
      viewport.scrollLeft = startScroll - dx;
    });

    window.addEventListener('pointerup', function () {
      if (!dragging) return;
      dragging = false;
      viewport.classList.remove('is-dragging');
      if (Math.abs(velocity) > 2 && !reducedMotion) momentum();
    });

    // не открыть ссылку после перетаскивания
    viewport.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); moved = false; }
    }, true);
  })();

  /* ----------------------------------------------------------
     4. Сезоны: полярный день / полярная ночь (тема всей страницы)
     ---------------------------------------------------------- */
  (function seasons() {
    var btns = $$('[data-season-btn]');
    if (!btns.length) return;

    function apply(season) {
      document.documentElement.setAttribute('data-season', season);
      btns.forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-season-btn') === season);
      });
    }

    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        apply(b.getAttribute('data-season-btn'));
      });
    });

    apply('day');
  })();

  /* ----------------------------------------------------------
     5. Форма брони: клиентский «проигрыш» заявки
     ---------------------------------------------------------- */
  (function bookingForm() {
    var form = $('[data-booking-form]');
    var panel = $('[data-ok-panel]');
    var rows = $('[data-ok-rows]');
    var again = $('[data-ok-again]');
    var errorBox = $('[data-date-error]');
    if (!form || !panel || !rows || !again) return;

    var checkin = form.elements.checkin;
    var checkout = form.elements.checkout;

    /* ---- даты: заезд не в прошлом, выезд строго после заезда ---- */
    function todayISO() {
      var d = new Date();
      var pad = function (n) { return (n < 10 ? '0' : '') + n; };
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }

    function clearError() {
      if (!errorBox) return;
      errorBox.hidden = true;
      errorBox.textContent = '';
      checkin.closest('.field').classList.remove('is-invalid');
      checkout.closest('.field').classList.remove('is-invalid');
    }

    function showError(text, field) {
      if (errorBox) {
        errorBox.textContent = text;
        errorBox.hidden = false;
      }
      if (field) {
        field.closest('.field').classList.add('is-invalid');
        field.setAttribute('aria-invalid', 'true');
        field.focus();
      }
    }

    function syncDateLimits() {
      checkin.min = todayISO();
      checkout.min = checkin.value || todayISO();
      if (checkin.value && checkout.value && checkout.value <= checkin.value) {
        checkout.value = '';
      }
    }

    syncDateLimits();
    checkin.addEventListener('change', function () {
      clearError();
      syncDateLimits();
    });
    checkout.addEventListener('change', clearError);

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      if (checkout.value <= checkin.value) {
        showError('Выезд должен быть позже заезда — поправьте даты.', checkout);
        return;
      }

      clearError();

      var data = {
        'Имя': form.elements.name.value.trim(),
        'Телефон': form.elements.phone.value.trim(),
        'Даты': formatDate(checkin.value) + ' — ' + formatDate(checkout.value),
        'Номер': form.elements.room.value
      };

      rows.innerHTML = '';
      Object.keys(data).forEach(function (key) {
        var row = document.createElement('div');
        var dt = document.createElement('dt');
        var dd = document.createElement('dd');
        dt.textContent = key;
        dd.textContent = data[key] || '—';
        row.appendChild(dt);
        row.appendChild(dd);
        rows.appendChild(row);
      });

      form.style.display = 'none';
      panel.classList.add('is-visible');
      panel.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    });

    again.addEventListener('click', function () {
      panel.classList.remove('is-visible');
      form.style.display = '';
      form.reset();
      clearError();
      syncDateLimits();
      form.elements.name.focus();
    });

    function formatDate(value) {
      if (!value) return '—';
      var parts = value.split('-');
      if (parts.length !== 3) return value;
      return parts[2] + '.' + parts[1] + '.' + parts[0];
    }
  })();
})();
