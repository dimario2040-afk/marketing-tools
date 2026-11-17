/* ============================================================
   «ФОРМА» — логика демо-кейса. Ноль зависимостей.
   Блоки: кастомный курсор, глитч-вспышки, 3D-наклон стеклянных
   карточек, reveal on scroll, бриф (клиентский «проигрыш»).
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
      if (title.classList.contains('is-glitching')) return;
      title.classList.add('is-glitching');
      setTimeout(function () { title.classList.remove('is-glitching'); }, 320);
    }

    function schedule() {
      timer = setTimeout(function () {
        flash();
        schedule();
      }, 3200 + Math.random() * 3400); // вспышка раз в 3.2–6.6 с
    }

    title.addEventListener('mouseenter', flash);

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
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        var rotY = (px - 0.5) * 2 * MAX;
        var rotX = (0.5 - py) * 2 * MAX;
        card.style.transform = 'perspective(900px) rotateX(' + rotX.toFixed(2) + 'deg) rotateY(' + rotY.toFixed(2) + 'deg)';
        card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      });

      card.addEventListener('mouseleave', function () {
        card.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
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
    if (!form || !panel || !rows || !again) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var data = {
        'Имя': form.elements.name.value.trim(),
        'Контакт': form.elements.contact.value.trim(),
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
    });
  })();
})();
