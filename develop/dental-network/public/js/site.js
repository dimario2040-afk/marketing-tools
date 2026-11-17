/* Progressive enhancement only: the page works without this file.
   1. Reveal-on-scroll (the CSS already shows everything when JS is off).
   2. Price calculator sum and the hint that explains it.
   3. Scroll progress bar, hero fact count-up, quotes slider (drag + arrows),
      magnetic pull on the main CTA buttons. Ideas in the spirit of
      21st.dev / React Bits effects, implemented in vanilla JS on purpose. */

(function () {
  'use strict';

  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
  var formatter = new Intl.NumberFormat('ru-RU');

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

  /* ---------- scroll progress bar ---------- */

  var progressBar = document.querySelector('[data-scroll-progress]');

  if (progressBar) {
    var pendingTick = false;

    var paintProgress = function () {
      pendingTick = false;
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    };

    window.addEventListener(
      'scroll',
      function () {
        if (!pendingTick) {
          pendingTick = true;
          requestAnimationFrame(paintProgress);
        }
      },
      { passive: true }
    );

    paintProgress();
  }

  /* ---------- hero fact count-up ---------- */

  var counters = document.querySelectorAll('[data-count]');

  if (counters.length && 'IntersectionObserver' in window && !reducedMotion) {
    var countObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          countObserver.unobserve(entry.target);

          var el = entry.target;
          var target = Number(el.getAttribute('data-count') || 0);
          if (!target) return;

          var startedAt = performance.now();
          var duration = 1500;

          var step = function (now) {
            var t = Math.min(1, (now - startedAt) / duration);
            var eased = 1 - Math.pow(1 - t, 3);
            el.textContent = formatter.format(Math.round(target * eased));
            if (t < 1) requestAnimationFrame(step);
          };

          requestAnimationFrame(step);
        });
      },
      { threshold: 0.6 }
    );

    counters.forEach(function (el) {
      countObserver.observe(el);
    });
  }

  /* ---------- quotes slider: drag + arrows + progress ---------- */

  var slider = document.querySelector('[data-slider]');

  if (slider) {
    var track = slider.querySelector('.quotes');
    var prevBtn = slider.querySelector('[data-slider-prev]');
    var nextBtn = slider.querySelector('[data-slider-next]');
    var progressEl = slider.querySelector('[data-slider-progress]');

    if (track && prevBtn && nextBtn && progressEl) {
      var paintPending = false;
      var cardStep = function () {
        var card = track.querySelector('.quote');
        if (!card) return track.clientWidth;
        var gap = parseFloat(getComputedStyle(track).columnGap || 0) || 0;
        return card.getBoundingClientRect().width + gap;
      };

      var paintSlider = function () {
        var maxScroll = track.scrollWidth - track.clientWidth;
        var minSpan = track.clientWidth / track.scrollWidth;
        var start = maxScroll > 0 ? track.scrollLeft / maxScroll : 0;
        var span = maxScroll > 0 ? Math.max(1 - minSpan, 0.2) : 1;
        progressEl.style.transform = 'scaleX(' + (minSpan + start * span).toFixed(4) + ')';
        prevBtn.disabled = track.scrollLeft <= 4;
        nextBtn.disabled = track.scrollLeft >= maxScroll - 4;
      };

      prevBtn.addEventListener('click', function () {
        track.scrollBy({ left: -cardStep(), behavior: reducedMotion ? 'auto' : 'smooth' });
      });

      nextBtn.addEventListener('click', function () {
        track.scrollBy({ left: cardStep(), behavior: reducedMotion ? 'auto' : 'smooth' });
      });

      track.addEventListener('scroll', function () {
        if (!paintPending) {
          paintPending = true;
          requestAnimationFrame(function () {
            paintPending = false;
            paintSlider();
          });
        }
      }, { passive: true });

      window.addEventListener('resize', paintSlider);
      paintSlider();

      if (finePointer) {
        var dragging = false;
        var moved = false;
        var startX = 0;
        var startScroll = 0;

        track.addEventListener('pointerdown', function (e) {
          if (e.pointerType !== 'mouse') return;
          dragging = true;
          moved = false;
          startX = e.clientX;
          startScroll = track.scrollLeft;
          try {
            track.setPointerCapture(e.pointerId);
          } catch (err) {
            /* synthetic or already-released pointer — drag still works */
          }
        });

        track.addEventListener('pointermove', function (e) {
          if (!dragging) return;
          var dx = e.clientX - startX;
          if (!moved && Math.abs(dx) > 6) {
            moved = true;
            track.classList.add('is-dragging');
          }
          if (moved) track.scrollLeft = startScroll - dx;
        });

        var endDrag = function () {
          if (!dragging) return;
          dragging = false;
          if (moved) {
            track.classList.remove('is-dragging');
            /* CSS scroll-snap takes over and re-snaps to the nearest card. */
            moved = false;
          }
        };

        track.addEventListener('pointerup', endDrag);
        track.addEventListener('pointercancel', endDrag);

        track.addEventListener('click', function (e) {
          if (moved) {
            e.preventDefault();
            e.stopPropagation();
          }
        }, true);
      }
    }
  }

  /* ---------- magnetic CTA pull ---------- */

  if (finePointer && !reducedMotion) {
    document.querySelectorAll('.magnet').forEach(function (el) {
      var targetX = 0;
      var targetY = 0;
      var cx = 0;
      var cy = 0;
      var inside = false;
      var raf = 0;

      var loop = function () {
        cx += (targetX - cx) * 0.18;
        cy += (targetY - cy) * 0.18;
        el.style.transform = 'translate(' + cx.toFixed(2) + 'px, ' + cy.toFixed(2) + 'px)';

        var settled = Math.abs(targetX - cx) < 0.15 && Math.abs(targetY - cy) < 0.15;
        if (settled && !inside) {
          el.style.transform = '';
          raf = 0;
          return;
        }
        raf = settled ? 0 : requestAnimationFrame(loop);
      };

      var kick = function () {
        if (!raf) raf = requestAnimationFrame(loop);
      };

      el.addEventListener('pointermove', function (e) {
        var rect = el.getBoundingClientRect();
        var dx = (e.clientX - rect.left - rect.width / 2) * 0.18;
        var dy = (e.clientY - rect.top - rect.height / 2) * 0.18;
        var limit = 7;
        targetX = Math.max(-limit, Math.min(limit, dx));
        targetY = Math.max(-limit, Math.min(limit, dy));
        inside = true;
        kick();
      });

      el.addEventListener('pointerleave', function () {
        inside = false;
        targetX = 0;
        targetY = 0;
        kick();
      });
    });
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

  /* ---------- booking replay (static hosting) ----------
     On static hosting there is no server to receive the booking: the forms
     submit with GET and this file replays what the Express routes did —
     prefilling the fields from the query and confirming client-side.
     Locally the server still handles POST, so this block stays idle unless
     someone opens /zapis with query parameters by hand. */

  var bookingForm = document.querySelector('.form--page');

  if (bookingForm && 'URLSearchParams' in window) {
    var bookingParams = new URLSearchParams(window.location.search);
    var qName = (bookingParams.get('name') || '').trim();
    var qPhone = (bookingParams.get('phone') || '').trim();
    var qBranch = (bookingParams.get('branch') || '').trim();
    var qTime = (bookingParams.get('time') || '').trim().slice(0, 40);
    var estimateSlugs = bookingParams.getAll('estimate').slice(0, 8);

    /* The server builds the comment from the estimator slugs and ignores the
       raw comment param — replay exactly that. */
    var pickedTitles = (function () {
      var titles = window.ESTIMATE_TITLES || {};
      return estimateSlugs
        .map(function (slug) { return titles[slug] || String(slug).slice(0, 60); })
        .filter(Boolean);
    })();

    var prefillBooking = function () {
      var nameInput = bookingForm.querySelector('#name');
      var phoneInput = bookingForm.querySelector('#phone');
      var branchSelect = bookingForm.querySelector('#branch');
      var commentField = bookingForm.querySelector('#comment');

      if (qName && nameInput && !nameInput.value) nameInput.value = qName;
      if (qPhone && phoneInput && !phoneInput.value) phoneInput.value = qPhone;
      if (qBranch && branchSelect) branchSelect.value = qBranch;
      if (pickedTitles.length && commentField && !commentField.value) {
        commentField.value = 'Интересует: ' + pickedTitles.join(', ') + '.';
      }
      if (qTime) {
        bookingForm.querySelectorAll('input[name="time"]').forEach(function (radio) {
          radio.checked = radio.value === qTime;
        });
      }
    };

    if (qName || qPhone) {
      var validName = qName.length >= 2;
      var validPhone = qPhone.replace(/\D/g, '').length >= 10;

      if (validName && validPhone && qBranch) {
        /* Confirmation panel — the client-side twin of booking-ok.ejs.
           Built with DOM APIs and textContent: the query is untrusted. */
        var panel = document.createElement('div');

        var panelEyebrow = document.createElement('p');
        panelEyebrow.className = 'eyebrow';
        panelEyebrow.textContent = 'Готово';

        var panelHeading = document.createElement('h2');
        panelHeading.className = 'page-title';
        panelHeading.tabIndex = -1;
        panelHeading.textContent = qName + ', заявка принята';

        var panelLead = document.createElement('p');
        panelLead.className = 'page-lead';
        panelLead.textContent =
          'Перезвоним на ' + qPhone + ' в течение 15 минут в рабочее время ' +
          (qTime ? 'и подтвердим время ' + qTime : 'и подберём время') +
          ' в клинике «' + qBranch + '».';

        var panelSummary = document.createElement('div');
        panelSummary.className = 'summary';
        var rows = [['Клиника', qBranch]];
        if (qTime) rows.push(['Время', qTime]);
        rows.push(['Телефон', qPhone]);
        if (pickedTitles.length) rows.push(['Комментарий', 'Интересует: ' + pickedTitles.join(', ') + '.']);
        rows.push(['Стоимость консультации', '0 ₽']);
        rows.forEach(function (row) {
          var cell = document.createElement('div');
          var dt = document.createElement('dt');
          var dd = document.createElement('dd');
          dt.textContent = row[0];
          dd.textContent = row[1];
          cell.appendChild(dt);
          cell.appendChild(dd);
          panelSummary.appendChild(cell);
        });

        var panelNote = document.createElement('p');
        panelNote.className = 'prose';
        panelNote.textContent = 'Это демонстрационный проект: заявка не сохранена и никуда не отправлена.';

        var panelActions = document.createElement('div');
        panelActions.className = 'page-actions';
        var homeLink = document.createElement('a');
        homeLink.className = 'btn';
        homeLink.href = './';
        homeLink.textContent = 'На главную';
        var servicesLink = document.createElement('a');
        servicesLink.className = 'link-arrow';
        servicesLink.href = 'uslugi';
        servicesLink.textContent = 'Посмотреть услуги';
        panelActions.appendChild(homeLink);
        panelActions.appendChild(servicesLink);

        panel.appendChild(panelEyebrow);
        panel.appendChild(panelHeading);
        panel.appendChild(panelLead);
        panel.appendChild(panelSummary);
        panel.appendChild(panelNote);
        panel.appendChild(panelActions);

        bookingForm.replaceWith(panel);
        panelHeading.focus();
      } else {
        var alertBox = document.createElement('p');
        alertBox.className = 'alert';
        alertBox.setAttribute('role', 'alert');
        alertBox.textContent =
          'Проверьте заявку: имя — от двух букв, телефон — полный, клинику выберите из списка.';
        bookingForm.parentNode.insertBefore(alertBox, bookingForm);
        prefillBooking();
      }
    } else {
      prefillBooking();
    }
  }
})();
