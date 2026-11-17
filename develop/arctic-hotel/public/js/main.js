/* ============================================================
   «69°» — логика демо-кейса. Ноль зависимостей.
   Блоки: reveal, маршруты (фото за курсором), drag-галерея
   с инерцией, сезоны (полярный день/ночь), форма (клиентский
   «проигрыш» заявки).
   ============================================================ */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var finePointer = window.matchMedia('(pointer: fine)').matches;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
     2. Маршруты: фото, следующее за курсором
     ---------------------------------------------------------- */
  (function routesFloater() {
    var wrap = $('.routes');
    var floater = $('.routes__photo');
    var img = floater ? floater.querySelector('img') : null;
    var list = $('.routes__list');
    if (!wrap || !floater || !img || !list || !finePointer) return;

    var targetX = 0, targetY = 0, curX = 0, curY = 0;
    var raf = null;
    var active = false;
    var started = false;

    // прелоад картинок, чтобы не мигало при первом наведении
    $$('.route', list).forEach(function (row) {
      var src = row.getAttribute('data-photo');
      if (src) { var pre = new Image(); pre.src = src; }
    });

    function tick() {
      curX += (targetX - curX) * 0.14;
      curY += (targetY - curY) * 0.14;
      floater.style.left = curX + 'px';
      floater.style.top = curY + 'px';
      if (active || Math.abs(targetX - curX) > 0.5 || Math.abs(targetY - curY) > 0.5) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = null;
      }
    }

    list.addEventListener('mousemove', function (e) {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!started) { curX = targetX; curY = targetY; started = true; }
      if (!raf) raf = requestAnimationFrame(tick);
    });

    $$('.route', list).forEach(function (row) {
      row.addEventListener('mouseenter', function () {
        var src = row.getAttribute('data-photo');
        if (!src) return;
        if (img.getAttribute('src') !== src) {
          img.setAttribute('src', src);
          img.setAttribute('alt', '');
        }
        floater.style.transform = 'translate(-50%, -50%) scale(1) rotate(0deg)';
        floater.classList.add('is-on');
        active = true;
      });
    });

    list.addEventListener('mouseleave', function () {
      floater.classList.remove('is-on');
      floater.style.transform = 'translate(-50%, -50%) scale(0.82) rotate(-2deg)';
      active = false;
    });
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
    if (!form || !panel || !rows || !again) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var data = {
        'Имя': form.elements.name.value.trim(),
        'Телефон': form.elements.phone.value.trim(),
        'Даты': formatDate(form.elements.checkin.value) + ' — ' + formatDate(form.elements.checkout.value),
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
    });

    function formatDate(value) {
      if (!value) return '—';
      var parts = value.split('-');
      if (parts.length !== 3) return value;
      return parts[2] + '.' + parts[1] + '.' + parts[0];
    }
  })();
})();
