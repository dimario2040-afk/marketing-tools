/* ============================================================
   NEON LAB — логика демо-кейса. Ноль зависимостей.
   Блоки: бургер-меню, кастомный курсор, глитч-вспышки,
   3D-наклон стеклянных карточек, reveal on scroll,
   бриф (клиентский «проигрыш»).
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
     2. Кастомный курсор: точка + отстающее кольцо
     ---------------------------------------------------------- */
  (function cursor() {
    if (!finePointer || reducedMotion) return;
    var dot = $('[data-cursor-dot]');
    var ring = $('[data-cursor-ring]');
    if (!dot || !ring) return;

    var mx = -100, my = -100;
    var rx = -100, ry = -100;
    var raf = null;

    function tick() {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      dot.style.transform = 'translate(' + mx + 'px, ' + my + 'px)';
      ring.style.transform = 'translate(' + rx + 'px, ' + ry + 'px)';
      raf = (Math.abs(mx - rx) > 0.3 || Math.abs(my - ry) > 0.3) ? requestAnimationFrame(tick) : null;
    }

    document.addEventListener('mousemove', function (e) {
      mx = e.clientX;
      my = e.clientY;
      if (!raf) raf = requestAnimationFrame(tick);
    });

    document.addEventListener('mouseover', function (e) {
      var interactive = e.target.closest && e.target.closest('a, button, input, select, textarea, [data-tilt]');
      ring.classList.toggle('is-hover', !!interactive);
    });
  })();

  /* ----------------------------------------------------------
     3. Глитч на титуле: редкие вспышки + вспышка при наведении
     ---------------------------------------------------------- */
  (function glitch() {
    var title = $('[data-glitch]');
    if (!title || reducedMotion) return;

    var timer = null;

    function flash() {
      // снимаем и возвращаем класс через reflow, чтобы CSS-анимация
      // перезапускалась на каждой вспышке, а не играла один раз
      title.classList.remove('is-glitching');
      void title.offsetWidth;
      title.classList.add('is-glitching');
      window.setTimeout(function () { title.classList.remove('is-glitching'); }, 320);
    }

    function schedule() {
      timer = window.setTimeout(function () {
        flash();
        schedule();
      }, 3200 + Math.random() * 3400); // вспышка раз в 3.2–6.6 с
    }

    title.addEventListener('mouseenter', flash);

    // если вкладка скрыта, не жжём таймер впустую
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (timer) { window.clearTimeout(timer); timer = null; }
      } else if (!timer) {
        schedule();
      }
    });

    schedule();
  })();

  /* ----------------------------------------------------------
     4. Стеклянные карточки: 3D-наклон + блик за курсором
     ---------------------------------------------------------- */
  (function tilt() {
    if (!finePointer || reducedMotion) return;
    var cards = $$('[data-tilt]');
    if (!cards.length) return;

    var MAX = 7; // градусов

    cards.forEach(function (card) {
      card.addEventListener('mousemove', function (e) {
        // пока карточка не «проявилась», наклон конфликтует с reveal-трансформом
        if (!card.classList.contains('is-in')) return;
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        var rotY = (px - 0.5) * 2 * MAX;
        var rotX = (0.5 - py) * 2 * MAX;
        card.style.transform = 'perspective(900px) rotateX(' + rotX.toFixed(2) + 'deg) rotateY(' + rotY.toFixed(2) + 'deg)';
        card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      });

      // сбрасываем в пустую строку, чтобы не держать 3D-контекст после ухода курсора
      card.addEventListener('mouseleave', function () {
        card.style.transform = '';
      });
    });
  })();

  /* ----------------------------------------------------------
     5. Бриф: клиентский «проигрыш» заявки
     ---------------------------------------------------------- */
  (function briefForm() {
    var form = $('[data-brief-form]');
    var panel = $('[data-ok-panel]');
    var rows = $('[data-ok-rows]');
    var again = $('[data-ok-again]');
    var errorBox = $('[data-contact-error]');
    if (!form || !panel || !rows || !again) return;

    var contact = form.elements.contact;

    // принимаем либо телефон (10+ цифр), либо почту — иначе честно говорим
    function looksLikeContact(value) {
      var v = value.trim();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return true;
      return v.replace(/\D/g, '').length >= 10;
    }

    function clearError() {
      if (!errorBox) return;
      errorBox.hidden = true;
      errorBox.textContent = '';
      contact.closest('.field').classList.remove('is-invalid');
      contact.removeAttribute('aria-invalid');
    }

    contact.addEventListener('input', clearError);

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      if (!looksLikeContact(contact.value)) {
        if (errorBox) {
          errorBox.textContent = 'Похоже, это не телефон и не почта. Оставьте контакт, по которому вам ответят.';
          errorBox.hidden = false;
        }
        contact.closest('.field').classList.add('is-invalid');
        contact.setAttribute('aria-invalid', 'true');
        contact.focus();
        return;
      }

      clearError();

      var data = {
        'Имя': form.elements.name.value.trim(),
        'Контакт': contact.value.trim(),
        'Задача': form.elements.type.value,
        'Описание': form.elements.about.value.trim()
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
      form.elements.name.focus();
    });
  })();
})();
