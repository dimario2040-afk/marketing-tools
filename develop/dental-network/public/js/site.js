/* Progressive enhancement only: the page works without this file.
   1. Reveal-on-scroll (the CSS already shows everything when JS is off).
   2. Price calculator sum and the hint that explains it. */

(function () {
  'use strict';

  /* ---------- reveal on scroll ---------- */

  var revealItems = document.querySelectorAll('.reveal');

  if (revealItems.length) {
    if (!('IntersectionObserver' in window)) {
      revealItems.forEach(function (el) {
        el.classList.add('is-in');
      });
    } else {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            var delay = Number(entry.target.getAttribute('data-delay') || 0);
            if (delay) entry.target.style.transitionDelay = delay + 'ms';
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          });
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
      );

      revealItems.forEach(function (el) {
        observer.observe(el);
      });
    }
  }

  /* ---------- price calculator ---------- */

  var estimator = document.querySelector('.estimator');

  if (estimator) {
    var boxes = Array.prototype.slice.call(
      estimator.querySelectorAll('input[type="checkbox"][data-price]')
    );
    var sumEl = estimator.querySelector('[data-estimate-sum]');
    var hintEl = estimator.querySelector('[data-estimate-hint]');
    var statusEl = estimator.querySelector('[data-estimate-status]');
    var formatter = new Intl.NumberFormat('ru-RU');

    var plural = function (n) {
      var mod10 = n % 10;
      var mod100 = n % 100;
      if (mod10 === 1 && mod100 !== 11) return 'услуга';
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'услуги';
      return 'услуг';
    };

    var update = function () {
      var picked = boxes.filter(function (box) {
        return box.checked;
      });
      var total = picked.reduce(function (sum, box) {
        return sum + Number(box.getAttribute('data-price') || 0);
      }, 0);

      if (sumEl) sumEl.textContent = formatter.format(total);

      if (hintEl) {
        hintEl.textContent = picked.length
          ? 'В плане ' + picked.length + ' ' + plural(picked.length) +
            '. Нижняя граница по прайсу — без диагностики и работ, которые выяснятся на приёме.'
          : 'Отметьте нужные услуги — покажем нижнюю границу стоимости и подставим их в заявку.';
      }

      if (statusEl) {
        statusEl.textContent = picked.length
          ? 'Предварительная сумма: ' + formatter.format(total) + ' рублей.'
          : 'Ничего не выбрано.';
      }
    };

    boxes.forEach(function (box) {
      box.addEventListener('change', update);
    });

    update();
  }
})();
