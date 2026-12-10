/* ============================================================
   СИГНАЛ — демо-лендинг (кейс 04)
   Ванильный JS, ноль зависимостей. Всё, что «собирает» демо,
   считается локально: ни одного сетевого запроса.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  };

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ----------------------------------------------------------
     1. Хром: прогресс, шапка, бургер, часы
     ---------------------------------------------------------- */
  (function chrome() {
    var header = $('[data-header]');
    var bar = $('[data-progress]');
    var progress = 0;
    var ticking = false;

    function update() {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      progress = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (bar) bar.style.transform = 'scaleX(' + progress + ')';
      if (header) header.classList.toggle('is-scrolled', window.scrollY > 24);
      ticking = false;
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();

    var burger = $('[data-burger]');
    var nav = $('#nav');

    function closeNav() {
      if (!nav || !burger) return;
      nav.classList.remove('is-open');
      document.body.classList.remove('nav-open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'Открыть меню');
    }

    if (burger && nav) {
      burger.addEventListener('click', function () {
        var open = nav.classList.toggle('is-open');
        document.body.classList.toggle('nav-open', open);
        burger.setAttribute('aria-expanded', String(open));
        burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      });

      $$('a', nav).forEach(function (link) {
        link.addEventListener('click', closeNav);
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeNav();
      });

      window.addEventListener('resize', function () {
        if (window.innerWidth > 960) closeNav();
      });
    }

    var clock = $('[data-clock]');
    if (clock) {
      var tick = function () {
        var time;
        try {
          time = new Date().toLocaleTimeString('ru-RU', {
            timeZone: 'Europe/Moscow',
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });
        } catch (e) {
          time = new Date().toLocaleTimeString('ru-RU', { hour12: false });
        }
        clock.textContent = 'MSK ' + time;
      };
      tick();
      window.setInterval(tick, 1000);
    }
  })();

  /* ----------------------------------------------------------
     2. Появление блоков и счётчики
     ---------------------------------------------------------- */
  (function reveals() {
    var items = $$('[data-reveal]');

    if (!('IntersectionObserver' in window) || reduceMotion) {
      items.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

      items.forEach(function (el) { io.observe(el); });
    }

    var stats = $('.stats');
    if (!stats) return;

    function animate(el) {
      var target = parseInt(el.getAttribute('data-count'), 10);
      if (isNaN(target)) return;
      if (reduceMotion) { el.textContent = String(target); return; }
      var start = 0;
      var duration = 900;
      function step(now) {
        if (!start) start = now;
        var p = Math.min(1, (now - start) / duration);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = String(Math.round(target * eased));
        if (p < 1) window.requestAnimationFrame(step);
      }
      window.requestAnimationFrame(step);
    }

    if (!('IntersectionObserver' in window) || reduceMotion) {
      $$('[data-count]', stats).forEach(function (el) {
        el.textContent = el.getAttribute('data-count');
      });
      return;
    }

    var counted = false;
    var so = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting && !counted) {
          counted = true;
          $$('[data-count]', stats).forEach(animate);
          so.disconnect();
        }
      });
    }, { threshold: 0.4 });

    so.observe(stats);
  })();

  /* ----------------------------------------------------------
     3. Шаги механики: подсветка и заливка рейла
     ---------------------------------------------------------- */
  (function steps() {
    var list = $$('[data-step]');
    if (!list.length) return;

    var rail = $('[data-rail]');

    function activate(index) {
      list.forEach(function (step, i) {
        step.classList.toggle('is-active', i <= index);
      });
      if (rail) rail.style.transform = 'scaleY(' + ((index + 1) / list.length) + ')';
    }

    if (!('IntersectionObserver' in window)) {
      activate(list.length - 1);
      return;
    }

    activate(0);

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          activate(list.indexOf(entry.target));
        }
      });
    }, { rootMargin: '-38% 0px -42% 0px', threshold: 0 });

    list.forEach(function (step) { io.observe(step); });
  })();

  /* ----------------------------------------------------------
     4. Демо-кампания
     ---------------------------------------------------------- */
  (function demo() {
    var form = $('[data-campaign-form]');
    var out = $('[data-out]');
    var log = $('[data-log]');
    var logBar = $('[data-log-bar]');
    var logState = $('[data-log-state]');
    var runBtn = $('[data-run]');
    var runLabel = $('[data-run-label]');
    var table = $('[data-leads]');
    if (!form || !out || !log || !table) return;

    var CITIES = {
      msk: { name: 'Москва', code: '495', districts: ['ЦАО', 'САО', 'ЮЗАО', 'СВАО'] },
      spb: { name: 'Санкт-Петербург', code: '812', districts: ['Центральный', 'Петроградский', 'Московский', 'Выборгский'] },
      kzn: { name: 'Казань', code: '843', districts: ['Вахитовский', 'Советский', 'Приволжский', 'Ново-Савиновский'] },
      ekb: { name: 'Екатеринбург', code: '343', districts: ['Центральный', 'Верх-Исетский', 'Октябрьский', 'Железнодорожный'] }
    };

    var NICHES = {
      windows: {
        label: 'Окна',
        pool: ['остекление', 'балконы', 'монтаж', 'замер', 'стеклопакеты', 'новостройки', 'дачи', 'ремонт', 'энергосбережение', 'подоконники'],
        keywords: [
          'пластиковые окна', 'остекление балконов', 'замена окон', 'окна в новостройку',
          'панорамное остекление', 'москитные сетки', 'откосы и подоконники',
          'стеклопакеты', 'остекление дачи', 'ремонт окон'
        ],
        names: ['СтеклоДом', 'Профиль-Окно', 'БалконСервис', 'ОкнаСевер', 'Тёплый Контур', 'Панорама', 'ОкнаПлюс', 'СветоПласт', 'ДомОкно', 'Алюр-Фасад', 'МастерОк', 'ГлассЛайн'],
        slugs: ['steklodom', 'profil-okno', 'balkon-service', 'okna-sever', 'teply-kontur', 'panorama-okna', 'okna-plus', 'svetoplast', 'dom-okno', 'alur-fasad', 'master-ok', 'glass-line'],
        sources: { 'Яндекс Карты': 5, '2ГИС': 4, 'Google Maps': 3, 'Каталоги': 3 },
        dups: 3
      },
      vent: {
        label: 'Вентиляция',
        pool: ['вентиляция', 'кондиционирование', 'монтаж', 'проектирование', 'офисы', 'рестораны', 'фильтры', 'обслуживание', 'приток', 'вытяжка'],
        keywords: [
          'вентиляция офиса', 'кондиционирование', 'приточная вентиляция', 'вытяжные системы',
          'монтаж вентиляции', 'обслуживание кондиционеров', 'вентиляция ресторана',
          'проектирование вентиляции', 'фильтры для вентиляции', 'чистка вентиляции'
        ],
        names: ['ВентПоток', 'КлиматСервис', 'ВоздухПро', 'ТеплоВент', 'Кондиционер-Сервис', 'АэроДом', 'ВентМастер', 'КомфортКлимат', 'Приток', 'ВытяжкаПлюс', 'КлиматЛаб', 'Бриз-Монтаж'],
        slugs: ['ventpotok', 'klimat-service', 'vozduh-pro', 'teplovent', 'cond-service', 'aero-dom', 'vent-master', 'comfort-klimat', 'pritok', 'vytyazhka-plus', 'klimat-lab', 'briz-montazh'],
        sources: { 'Яндекс Карты': 5, '2ГИС': 4, 'Google Maps': 3, 'Каталоги': 3 },
        dups: 3
      },
      web: {
        label: 'Веб-студии',
        pool: ['лендинги', 'интерфейсы', 'React', 'аналитика', 'поддержка', 'e-commerce', 'дизайн', 'SEO', 'интеграции', 'MVP'],
        keywords: [
          'разработка сайтов', 'лендинг под ключ', 'веб-студия', 'интерфейс приложения',
          'React-разработка', 'интеграция CRM', 'аудит сайта', 'поддержка сайта',
          'интернет-магазин', 'MVP за месяц'
        ],
        names: ['Код-Студия', 'ПиксельЛаб', 'ВебФабрика', 'Digital-Поток', 'Интерфейс', 'ЛендингПро', 'СайтМастер', 'Продукт-Лаб', 'ВерсткаПлюс', 'Аналитика-Групп', 'Дизайн-Бюро', 'ДевХаус'],
        slugs: ['code-studio', 'pixel-lab', 'web-fabrika', 'digital-potok', 'interface', 'landing-pro', 'sait-master', 'product-lab', 'verstka-plus', 'analytics-group', 'design-bureau', 'dev-house'],
        sources: { 'Яндекс Карты': 5, '2ГИС': 4, 'Google Maps': 3, 'Каталоги': 3 },
        dups: 3
      },
      outdoor: {
        label: 'Наружка',
        pool: ['билборды', 'сити-формат', 'вывески', 'печать', 'монтаж', 'медиафасады', 'digital', 'аренда', 'производство', 'согласование'],
        keywords: [
          'наружная реклама', 'аренда билборда', 'сити-формат', 'производство вывесок',
          'медиафасад', 'печать баннеров', 'монтаж рекламы', 'реклама на фасаде',
          'согласование вывески', 'digital-экраны'
        ],
        names: ['Билборд-Сити', 'НаружкаПлюс', 'Реклама-Центр', 'ЩитМедиа', 'Формат-А', 'Сити-Борд', 'МедиаФасад', 'ВывескаПро', 'Печать-Город', 'Реклама-Сервис', 'Бранд-Стрит', 'ЭкранМедиа'],
        slugs: ['billboard-city', 'naruzhka-plus', 'reklama-center', 'shit-media', 'format-a', 'city-board', 'media-fasad', 'vyveska-pro', 'pechat-gorod', 'reklama-service', 'brand-street', 'ekran-media'],
        sources: { 'Яндекс Карты': 5, '2ГИС': 4, 'Google Maps': 3, 'Каталоги': 3 },
        dups: 3
      }
    };

    /* Набор флагов на 12 лидов: почта / сайт / соцсети.
       Score считается из них же — как в описании продукта. */
    var FLAGS = [
      [1, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 1],
      [1, 0, 0], [0, 1, 0], [1, 0, 1], [0, 0, 0],
      [1, 1, 0], [0, 1, 1], [1, 0, 0], [0, 0, 0]
    ];

    var SOURCES = ['Яндекс Карты', '2ГИС', 'Google Maps', 'Каталоги'];

    function buildLeads(key) {
      var niche = NICHES[key];
      return niche.names.map(function (name, i) {
        var flags = FLAGS[i];
        var tags = [
          niche.pool[i % niche.pool.length],
          niche.pool[(i + 3) % niche.pool.length],
          niche.pool[(i + 6) % niche.pool.length]
        ].filter(function (tag, index, arr) { return arr.indexOf(tag) === index; });

        return {
          name: name,
          slug: niche.slugs[i],
          email: !!flags[0],
          site: !!flags[1],
          social: !!flags[2],
          source: SOURCES[i % SOURCES.length],
          tags: tags
        };
      });
    }

    var LEAD_SETS = {
      windows: buildLeads('windows'),
      vent: buildLeads('vent'),
      web: buildLeads('web'),
      outdoor: buildLeads('outdoor')
    };

    function scoreOf(lead) {
      var score = 40 + 10 + 5; // телефон + адрес + название
      if (lead.email) score += 25;
      if (lead.site) score += 15;
      if (lead.social) score += 5;
      return score;
    }

    function bandOf(score) {
      if (score >= 71) return 'hot';
      if (score >= 31) return 'warm';
      return 'cold';
    }

    function esc(value) {
      return String(value).replace(/[&<>"']/g, function (ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
      });
    }

    function pad(index) {
      return index < 9 ? '0' + (index + 1) : String(index + 1);
    }

    function phone(city, index) {
      return '+7 ' + city.code + ' 000-00-' + pad(index);
    }

    var state = {
      niche: 'windows',
      city: 'msk',
      tag: null,
      showAll: false
    };

    var running = false;
    var timers = [];

    function wait(ms) {
      return new Promise(function (resolve) { timers.push(window.setTimeout(resolve, ms)); });
    }

    function clearTimers() {
      timers.forEach(function (id) { window.clearTimeout(id); });
      timers = [];
    }

    function addLine(text, cls) {
      var li = document.createElement('li');
      li.className = 'log__line' + (cls ? ' ' + cls : '');
      li.textContent = text;
      log.appendChild(li);
      log.scrollTop = log.scrollHeight;
    }

    function resetLog(message) {
      log.innerHTML = '';
      var li = document.createElement('li');
      li.className = 'log__line log__line--idle';
      li.textContent = message;
      log.appendChild(li);
      logBar.style.width = '0%';
      logState.textContent = 'ожидание';
    }

    function cityOf(key) { return CITIES[key] || CITIES.msk; }
    function nicheOf(key) { return NICHES[key] || NICHES.windows; }
    function leadsOf(key) { return LEAD_SETS[key] || LEAD_SETS.windows; }

    function tagCounts(leads) {
      var map = {};
      leads.forEach(function (lead) {
        lead.tags.forEach(function (tag) {
          map[tag] = (map[tag] || 0) + 1;
        });
      });
      return Object.keys(map)
        .map(function (tag) { return { tag: tag, count: map[tag] }; })
        .sort(function (a, b) { return b.count - a.count || a.tag.localeCompare(b.tag, 'ru'); });
    }

    function visibleLeads() {
      var leads = leadsOf(state.niche);
      if (!state.tag) return leads;
      return leads.filter(function (lead) {
        return lead.tags.indexOf(state.tag) !== -1;
      });
    }

    function renderRows() {
      var city = cityOf(state.city);
      var leads = visibleLeads();
      var rows = state.tag || state.showAll ? leads : leads.slice(0, 6);

      table.innerHTML = rows.map(function (lead) {
        var index = leadsOf(state.niche).indexOf(lead);
        var score = scoreOf(lead);
        var band = bandOf(score);
        var address = city.name + ' · ' + city.districts[index % city.districts.length];
        var mail = lead.email ? '<span class="lead__mail">hello@' + lead.slug + '.demo</span>' : '';
        var site = lead.site ? '<span class="lead__site">' + lead.slug + '.demo</span>' : '';
        var scoreTitle = 'Телефон 40 · email ' + (lead.email ? 25 : 0) +
          ' · сайт ' + (lead.site ? 15 : 0) + ' · адрес 10 · название 5 · соцсети ' + (lead.social ? 5 : 0);

        return '<tr>' +
          '<td data-label="Компания">' +
            '<span class="lead__name">' + esc(lead.name) + '</span>' +
            '<span class="lead__site">' + esc(address) + '</span>' + site +
          '</td>' +
          '<td data-label="Контакт">' +
            '<span class="lead__phone">' + phone(city, index) + '</span>' + mail +
          '</td>' +
          '<td data-label="Источник"><span class="lead__src">' + esc(lead.source) + '</span></td>' +
          '<td data-label="Теги"><span class="lead__tags">' +
            lead.tags.map(function (tag) { return '<span>' + esc(tag) + '</span>'; }).join('') +
          '</span></td>' +
          '<td data-label="Score">' +
            '<span class="score score--' + band + '" title="' + esc(scoreTitle) + '">' +
              '<span class="score__bar" aria-hidden="true"><i style="width:' + score + '%"></i></span>' +
              '<b>' + score + '</b>' +
            '</span>' +
          '</td>' +
        '</tr>';
      }).join('');

      var more = $('[data-more]');
      var moreCount = $('[data-more-count]');
      if (more) {
        var hideMore = !!state.tag || state.showAll || leads.length <= 6;
        more.hidden = hideMore;
        if (moreCount) moreCount.textContent = '(' + leads.length + ')';
      }
    }

    function renderCloud() {
      var cloud = $('[data-cloud]');
      if (!cloud) return;
      var counts = tagCounts(leadsOf(state.niche));
      var max = counts.reduce(function (acc, item) { return Math.max(acc, item.count); }, 1);

      cloud.innerHTML = counts.map(function (item) {
        var weight = Math.round((item.count / max) * 4);
        return '<button type="button" data-tag="' + esc(item.tag) + '" style="--w:' + weight + '"' +
          (state.tag === item.tag ? ' class="is-on"' : '') + '>' +
          esc(item.tag) + '<i>' + item.count + '</i></button>';
      }).join('');
    }

    function syncTagFilter() {
      var filter = $('[data-tag-filter]');
      var name = $('[data-tag-name]');
      if (!filter || !name) return;
      filter.hidden = !state.tag;
      name.textContent = state.tag || '';
    }

    function renderKeywords() {
      var list = $('[data-keywords]');
      if (!list) return;
      list.innerHTML = nicheOf(state.niche).keywords.map(function (word) {
        return '<li>' + esc(word) + '</li>';
      }).join('');
    }

    function summary(leads) {
      var hot = 0;
      var warm = 0;
      leads.forEach(function (lead) {
        var band = bandOf(scoreOf(lead));
        if (band === 'hot') hot++;
        else if (band === 'warm') warm++;
      });
      return { total: leads.length, hot: hot, warm: warm };
    }

    function renderOut() {
      var niche = nicheOf(state.niche);
      var city = cityOf(state.city);
      var leads = leadsOf(state.niche);
      var stats = summary(leads);

      var title = $('[data-out-title]');
      if (title) title.textContent = 'Кампания «' + niche.label + ' · ' + city.name + '»';

      var total = $('[data-out-total]');
      var hot = $('[data-out-hot]');
      var dups = $('[data-out-dups]');
      if (total) total.textContent = String(stats.total);
      if (hot) hot.textContent = String(stats.hot);
      if (dups) dups.textContent = String(niche.dups);

      renderKeywords();
      renderCloud();
      syncTagFilter();
      renderRows();

      out.hidden = false;

      if (!reduceMotion) {
        var rect = out.getBoundingClientRect();
        if (rect.top > window.innerHeight - 100) {
          out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    }

    function snapshotForm() {
      var data = new FormData(form);
      var niche = data.get('niche');
      var city = data.get('city');
      state.niche = NICHES[niche] ? niche : 'windows';
      state.city = CITIES[city] ? city : 'msk';
      state.tag = null;
      state.showAll = false;
      return {
        niche: state.niche,
        city: state.city,
        site: String(data.get('site') || '').trim()
      };
    }

    function runDemo() {
      if (running) return;

      var input = snapshotForm();
      var niche = nicheOf(input.niche);
      var city = cityOf(input.city);
      var leads = leadsOf(input.niche);
      var stats = summary(leads);
      var raw = Object.keys(niche.sources).reduce(function (sum, key) {
        return sum + niche.sources[key];
      }, 0);

      running = true;
      runBtn.disabled = true;
      runLabel.textContent = 'Собираю…';
      logState.textContent = 'выполняется';
      out.hidden = true;
      state.tag = null;
      state.showAll = false;
      syncTagFilter();
      log.innerHTML = '';
      logBar.style.width = '0%';

      var plan = [
        ['читаю профиль: ' + (input.site ? input.site + ' · ' : '') + niche.label + ' · ' + city.name, 8],
        ['AI: ' + niche.keywords.length + ' ключевых фраз · ' + tagCounts(leads).length + ' тегов', 20]
      ];

      Object.keys(niche.sources).forEach(function (source) {
        var count = niche.sources[source];
        var noun = count === 1 ? 'организация' : (count < 5 ? 'организации' : 'организаций');
        plan.push([source + ' — ' + count + ' ' + noun, 0]);
      });

      plan.push(['дедупликация: ' + raw + ' → ' + leads.length + ' уникальных (−' + niche.dups + ')', 62]);
      plan.push(['нормализация телефонов: ' + leads.length + '/' + leads.length, 74]);
      plan.push(['скоринг: ' + stats.hot + ' горячих · ' + stats.warm + ' тёплых', 86]);
      plan.push(['готово: ' + leads.length + ' лидов в демо-срезе', 100]);

      var sourceStep = 0;
      var sourceCount = Object.keys(niche.sources).length;
      var progress = 20;

      function nextProgress(step) {
        if (step[1]) { progress = step[1]; return step[1]; }
        sourceStep++;
        progress = 20 + Math.round((sourceStep / sourceCount) * 34);
        return progress;
      }

      var chain = Promise.resolve();
      plan.forEach(function (step, i) {
        chain = chain.then(function () {
          if (!reduceMotion) return wait(i === 0 ? 120 : 230);
          return null;
        }).then(function () {
          var isLast = i === plan.length - 1;
          addLine(step[0], isLast ? 'is-ok' : '');
          logBar.style.width = nextProgress(step) + '%';
        });
      });

      chain.then(function () {
        if (!reduceMotion) return wait(260);
        return null;
      }).then(function () {
        logState.textContent = 'готово';
        running = false;
        runBtn.disabled = false;
        runLabel.textContent = 'Запустить демо-сбор';
        renderOut();
      }).catch(function () {
        running = false;
        runBtn.disabled = false;
        runLabel.textContent = 'Запустить демо-сбор';
        logState.textContent = 'ошибка';
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      runDemo();
    });

    $$('input[name="niche"], select[name="city"]', form).forEach(function (control) {
      control.addEventListener('change', function () {
        if (running) return;
        clearTimers();
        state.tag = null;
        state.showAll = false;
        out.hidden = true;
        resetLog('Профиль изменён. Запустите сбор заново.');
      });
    });

    $('[data-more]') && $('[data-more]').addEventListener('click', function () {
      state.showAll = true;
      renderRows();
    });

    $('[data-tag-reset]') && $('[data-tag-reset]').addEventListener('click', function () {
      state.tag = null;
      state.showAll = false;
      syncTagFilter();
      renderCloud();
      renderRows();
    });

    $('[data-cloud]') && $('[data-cloud]').addEventListener('click', function (e) {
      var button = e.target.closest('button[data-tag]');
      if (!button) return;
      var tag = button.getAttribute('data-tag');
      state.tag = state.tag === tag ? null : tag;
      state.showAll = false;
      syncTagFilter();
      renderCloud();
      renderRows();
    });

    $('[data-csv]') && $('[data-csv]').addEventListener('click', function () {
      var city = cityOf(state.city);
      var leads = leadsOf(state.niche);
      var all = leadsOf(state.niche);
      var rows = [['Компания', 'Телефон', 'Email', 'Сайт', 'Город', 'Источник', 'Теги', 'Lead Score']];

      visibleLeads().forEach(function (lead) {
        var index = all.indexOf(lead);
        var score = scoreOf(lead);
        rows.push([
          lead.name,
          phone(city, index),
          lead.email ? 'hello@' + lead.slug + '.demo' : '',
          lead.site ? lead.slug + '.demo' : '',
          city.name,
          lead.source,
          lead.tags.join(', '),
          String(score)
        ]);
      });

      var csv = '\ufeff' + rows.map(function (row) {
        return row.map(function (cell) {
          return '"' + String(cell).replace(/"/g, '""') + '"';
        }).join(';');
      }).join('\r\n');

      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'signal-demo-leads.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);

      toast('CSV собран локально: ' + visibleLeads().length + ' строк, демо-данные.');
    });

    $$('[data-crm]').forEach(function (button) {
      button.addEventListener('click', function () {
        var crm = button.getAttribute('data-crm');
        toast(crm + ': в демо не подключено. Кнопка ничего не отправляет.');
      });
    });

    var toastEl = $('[data-toast]');
    var toastTimer = null;

    function toast(message) {
      if (!toastEl) return;
      toastEl.textContent = message;
      toastEl.hidden = false;
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(function () { toastEl.hidden = true; }, 3600);
    }

    resetLog('Выберите профиль и нажмите «Запустить демо-сбор».');
  })();

  /* ----------------------------------------------------------
     5. Форма заявки: локальная валидация, без сети
     ---------------------------------------------------------- */
  (function contactForm() {
    var form = $('[data-form]');
    if (!form) return;

    var error = $('[data-form-error]');
    var ok = $('[data-form-ok]');

    function showError(message, field) {
      if (ok) ok.hidden = true;
      if (error) {
        error.textContent = message;
        error.hidden = false;
      }
      if (field && typeof field.focus === 'function') field.focus();
    }

    function clearError() {
      if (error) {
        error.hidden = true;
        error.textContent = '';
      }
    }

    $$('.field input, .field select, .check input', form).forEach(function (input) {
      input.addEventListener('input', clearError);
      input.addEventListener('change', clearError);
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var name = form.elements.name;
      var company = form.elements.company;
      var contact = form.elements.contact;
      var consent = form.elements.consent;

      if (!name || name.value.trim().length < 2) {
        showError('Напишите имя — хотя бы два символа.', name);
        return;
      }

      if (!company || company.value.trim().length < 2) {
        showError('Добавьте название компании.', company);
        return;
      }

      var value = contact ? contact.value.trim() : '';
      var isPhone = /^[\d\s+()\-]{10,20}$/.test(value);
      var isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

      if (!isPhone && !isEmail) {
        showError('Нужен телефон или email: +7 900 000-00-00 либо name@company.ru.', contact);
        return;
      }

      if (!consent || !consent.checked) {
        showError('Отметьте согласие — без него кнопка не сработает даже в демо.', consent);
        return;
      }

      clearError();
      if (ok) {
        ok.textContent = 'Проверки пройдены. Это демо: данные остались в браузере и никуда не отправлены. В реальном проекте здесь ушла бы заявка.';
        ok.hidden = false;
      }

      var submit = form.querySelector('button[type="submit"]');
      if (submit) {
        submit.disabled = true;
        submit.textContent = 'Отправлено (демо)';
      }
    });
  })();
})();
