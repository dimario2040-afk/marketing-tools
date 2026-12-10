/* ОБЖИГ — demo case 09
   Shared shell, catalog filters, product page, cart drawer, checkout demo.
   No dependencies, no external requests. Cart lives in localStorage. */
'use strict';

(() => {
  const doc = document;
  const body = doc.body;
  const page = body.dataset.page || 'home';
  const CART_KEY = 'obzhig-cart-v1';
  const SHIPPING = 490;
  const FREE_SHIPPING = 5000;

  let DATA = null;
  let cart = [];
  let toastTimer = 0;
  let lastCartTrigger = null;

  const $ = (selector, root = doc) => root.querySelector(selector);
  const $$ = (selector, root = doc) => Array.from(root.querySelectorAll(selector));

  const esc = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (char) => {
      const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
      return map[char];
    });

  const money = (value) =>
    new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(value).replace(/\u00A0/g, ' ') +
    ' ₽';

  const plural = (number, one, few, many) => {
    const mod10 = number % 10;
    const mod100 = number % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
    return many;
  };

  const glazeById = (id) => (DATA ? DATA.glazes.find((glaze) => glaze.id === id) : null);
  const glazeName = (id) => (glazeById(id) ? glazeById(id).name : '');
  const collectionById = (id) => (DATA ? DATA.collections.find((collection) => collection.id === id) : null);
  const productById = (id) => (DATA ? DATA.products.find((product) => product.id === id) : null);
  const productImage = (product) => (product && product.images && product.images[0] ? product.images[0].src : '');
  const productAlt = (product) => (product && product.images && product.images[0] ? product.images[0].alt : product ? product.name : '');

  function preloadImages(urls) {
    const unique = [...new Set(urls.filter(Boolean))];
    return Promise.all(
      unique.map(
        (src) =>
          new Promise((resolve) => {
            const image = new Image();
            image.onload = () => resolve();
            image.onerror = () => resolve();
            image.src = src;
          }),
      ),
    );
  }

  /* ----------------------------------------------------------------------
     Toast
     ---------------------------------------------------------------------- */

  function toast(message) {
    const el = doc.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('is-visible'), 3800);
  }

  /* ----------------------------------------------------------------------
     Shell: header, mobile menu, footer, cart drawer, toast
     ---------------------------------------------------------------------- */

  function shellHeader() {
    return `
      <div class="topbar">
        <div class="wrap topbar__inner">
          <span>Бесплатная доставка от 5 000 ₽</span>
          <a href="shop.html">Смотреть каталог <span aria-hidden="true">↗</span></a>
          <span class="topbar__right">Суздаль · самовывоз по записи</span>
        </div>
      </div>
      <header class="header" id="header">
        <div class="wrap header__inner">
          <nav class="nav" aria-label="Основная навигация">
            <a href="shop.html" data-nav="shop">Каталог</a>
            <a href="index.html#collections" data-nav="collections">Коллекции</a>
            <a href="about.html" data-nav="about">Мастерская</a>
            <a href="journal.html" data-nav="journal">Журнал</a>
          </nav>
          <a class="brand" href="index.html" aria-label="ОБЖИГ — на главную">
            <span class="brand__name">ОБЖИГ</span>
            <span class="brand__sub">керамическая мастерская</span>
          </a>
          <div class="header__actions">
            <a class="header__link" href="about.html#visit">Связаться</a>
            <button class="cart-btn" type="button" data-cart-open aria-label="Открыть корзину">
              <span>Корзина</span><span class="cart-btn__count" data-cart-count data-empty="true">0</span>
            </button>
            <button class="burger" id="burger" type="button" aria-label="Меню" aria-expanded="false" aria-controls="mobileMenu">
              <span></span><span></span><span></span>
            </button>
          </div>
        </div>
      </header>
      <div class="mobile-menu" id="mobileMenu" aria-hidden="true">
        <div class="wrap mobile-menu__inner">
          <p class="mobile-menu__kicker">Меню · ОБЖИГ</p>
          <nav class="mobile-menu__nav" aria-label="Мобильная навигация">
            <a href="shop.html"><span>01</span>Каталог</a>
            <a href="index.html#collections"><span>02</span>Коллекции</a>
            <a href="about.html"><span>03</span>Мастерская</a>
            <a href="journal.html"><span>04</span>Журнал</a>
          </nav>
          <div class="mobile-menu__foot">
            <button type="button" data-cart-open>Корзина <span data-cart-count>0</span></button>
            <a href="about.html#visit">Суздаль, ул. Ленина, 12</a>
            <a href="mailto:hello@obzhig.demo">hello@obzhig.demo</a>
          </div>
        </div>
      </div>
    `;
  }

  function shellFooter() {
    return `
      <footer class="footer" id="footer">
        <div class="wrap">
          <div class="footer__top">
            <div class="footer__brand">
              <a class="brand" href="index.html" aria-label="ОБЖИГ — на главную">
                <span class="brand__name">ОБЖИГ</span>
                <span class="brand__sub">керамическая мастерская</span>
              </a>
              <p>Посуда, которую делают руками в Суздале. Малые партии, честная глина, глазури без свинца.</p>
            </div>
            <div class="footer__cols">
              <div>
                <p class="footer__title">Каталог</p>
                <a href="shop.html">Все предметы</a>
                <a href="shop.html?collection=coffee">Для кофе</a>
                <a href="shop.html?collection=table">Стол</a>
                <a href="shop.html?collection=vases">Вазы</a>
                <a href="shop.html?collection=sets">Наборы</a>
              </div>
              <div>
                <p class="footer__title">Мастерская</p>
                <a href="about.html">О нас</a>
                <a href="journal.html">Журнал</a>
                <a href="about.html#faq">Вопросы</a>
                <a href="about.html#visit">Как приехать</a>
              </div>
              <div>
                <p class="footer__title">Связь</p>
                <a href="mailto:hello@obzhig.demo">hello@obzhig.demo</a>
                <a href="tel:+79990000919">+7 999 000-09-19</a>
                <a href="credits.html">Фото и лицензии</a>
              </div>
            </div>
          </div>
          <div class="footer__note">
            <p>«ОБЖИГ» — вымышленная мастерская для портфолио. Посуда, цены, имена и адрес придуманы. Фотографии — Unsplash, авторы на странице «Фото и лицензии». Оплата не подключена, заказы не отправляются.</p>
            <div class="footer__meta">
              <span>© 2026 ОБЖИГ</span>
              <span>Демо-кейс 09</span>
              <a href="../">Все кейсы</a>
            </div>
          </div>
        </div>
      </footer>
    `;
  }

  function shellCart() {
    return `
      <div class="cart-scrim" id="cartScrim" hidden></div>
      <aside class="cart" id="cartDrawer" aria-hidden="true" aria-label="Корзина">
        <div class="cart__head">
          <div>
            <p class="kicker">Ваш заказ</p>
            <h2>Корзина <span data-cart-count>0</span></h2>
          </div>
          <button class="icon-close" type="button" data-cart-close aria-label="Закрыть корзину">×</button>
        </div>
        <div class="cart__body" id="cartBody"></div>
        <div class="cart__foot" id="cartFoot" hidden></div>
      </aside>
      <div class="toast" id="toast" role="status" aria-live="polite"></div>
    `;
  }

  function renderShell() {
    const headerMount = doc.getElementById('siteHeader');
    if (headerMount) headerMount.outerHTML = shellHeader();

    const footerMount = doc.getElementById('siteFooter');
    if (footerMount) footerMount.outerHTML = shellFooter();

    if (!doc.getElementById('cartDrawer')) {
      body.insertAdjacentHTML('beforeend', shellCart());
    }

    markActiveNav();
  }

  function markActiveNav() {
    const params = new URLSearchParams(window.location.search);
    const collection = params.get('collection');
    const active = page === 'shop' ? collection || 'shop' : page === 'product' || page === 'checkout' ? 'shop' : page;
    $$('.nav a').forEach((link) => {
      link.classList.toggle('is-active', link.dataset.nav === active);
    });
  }

  function bindMenu() {
    const menu = doc.getElementById('mobileMenu');
    const burger = doc.getElementById('burger');
    if (!menu || !burger) return;

    const setMenu = (open) => {
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
      burger.setAttribute('aria-expanded', String(open));
      body.classList.toggle('menu-open', open);
      syncLock();
    };

    burger.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
    menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));
    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) setMenu(false);
    });
    window.__obzhigSetMenu = setMenu;
  }

  function syncLock() {
    const menuOpen = doc.getElementById('mobileMenu')?.classList.contains('is-open');
    const cartOpen = doc.getElementById('cartDrawer')?.classList.contains('is-open');
    body.classList.toggle('no-scroll', Boolean(menuOpen || cartOpen));
  }

  /* ----------------------------------------------------------------------
     Cart
     ---------------------------------------------------------------------- */

  function loadCart() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(CART_KEY) || '[]');
      if (!Array.isArray(saved)) return;
      cart = saved
        .filter((item) => item && item.id && item.name && Number.isFinite(Number(item.price)) && Number(item.qty) > 0)
        .map((item) => ({
          key: String(item.key || `${item.id}|${item.glaze || ''}`),
          id: String(item.id),
          name: String(item.name),
          price: Number(item.price),
          glaze: String(item.glaze || ''),
          image: String(item.image || ''),
          qty: Math.min(99, Math.max(1, Math.round(Number(item.qty)))),
        }));
    } catch (error) {
      cart = [];
    }
  }

  function saveCart() {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (error) {
      /* Storage may be unavailable; the cart still works in memory. */
    }
  }

  const cartCount = () => cart.reduce((sum, item) => sum + item.qty, 0);
  const cartSubtotal = () => cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  function renderCartCount() {
    const count = cartCount();
    $$('[data-cart-count]').forEach((el) => {
      el.textContent = String(count);
      el.dataset.empty = count === 0 ? 'true' : 'false';
    });
  }

  function cartItemHTML(item) {
    const glaze = glazeName(item.glaze);
    return `
      <div class="cart-item" data-key="${esc(item.key)}">
        <img class="cart-item__image" src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy">
        <div class="cart-item__body">
          <p class="cart-item__name">${esc(item.name)}</p>
          <p class="cart-item__meta">${glaze ? `Глазурь «${esc(glaze)}»` : 'Ручная работа'}</p>
          <div class="cart-item__qty">
            <button type="button" data-cart-dec aria-label="Уменьшить количество">−</button>
            <span>${item.qty}</span>
            <button type="button" data-cart-inc aria-label="Увеличить количество">+</button>
          </div>
        </div>
        <div>
          <p class="cart-item__price">${money(item.price * item.qty)}</p>
          <button class="cart-item__remove" type="button" data-cart-remove>Убрать</button>
        </div>
      </div>
    `;
  }

  function syncCartWithData() {
    if (!DATA || !DATA.products.length) return;
    let changed = false;
    cart = cart
      .map((item) => {
        const product = productById(item.id);
        if (!product) {
          changed = true;
          return null;
        }
        const glaze = glazeById(item.glaze) ? item.glaze : product.glaze;
        const image = productImage(product);
        if (item.name !== product.name || item.price !== product.price || item.image !== image || item.glaze !== glaze) {
          changed = true;
        }
        return {
          ...item,
          key: `${product.id}|${glaze}`,
          name: product.name,
          price: product.price,
          image,
          glaze,
        };
      })
      .filter(Boolean);
    if (changed) {
      saveCart();
      renderCart();
    }
  }

  function renderCart() {
    const bodyEl = doc.getElementById('cartBody');
    const footEl = doc.getElementById('cartFoot');
    if (!bodyEl || !footEl) return;

    if (!cart.length) {
      bodyEl.innerHTML = `
        <div class="cart-empty">
          <h3>Пока пусто</h3>
          <p>Начните с кружки или соберите набор — посуда сама подскажет, что нужно.</p>
          <a class="btn btn--small" href="shop.html">В каталог <span class="btn__arrow">→</span></a>
        </div>
      `;
      footEl.hidden = true;
      footEl.innerHTML = '';
      renderCartCount();
      doc.dispatchEvent(new CustomEvent('obzhig:cart'));
      return;
    }

    bodyEl.innerHTML = cart.map(cartItemHTML).join('');
    const subtotal = cartSubtotal();
    const left = Math.max(0, FREE_SHIPPING - subtotal);
    const progress = Math.min(100, Math.round((subtotal / FREE_SHIPPING) * 100));

    footEl.hidden = false;
    footEl.innerHTML = `
      <div class="cart-progress">
        <div class="cart-progress__text">
          <span>${left > 0 ? `До бесплатной доставки ${money(left)}` : 'Бесплатная доставка'}</span>
          <span>${subtotal >= FREE_SHIPPING ? '0 ₽' : money(SHIPPING)}</span>
        </div>
        <div class="cart-progress__bar"><span style="width:${progress}%"></span></div>
      </div>
      <div class="cart-total">
        <span>Итого</span>
        <strong>${money(subtotal)}</strong>
      </div>
      <a class="btn btn--wide" href="checkout.html">Оформить заказ <span class="btn__arrow">→</span></a>
      <p class="cart__note">Доставка рассчитывается на следующем шаге. Демо: оплата не подключена.</p>
    `;
    renderCartCount();
    doc.dispatchEvent(new CustomEvent('obzhig:cart'));
  }

  function addToCart(id, glazeId, quantity = 1) {
    const product = productById(id);
    if (!product) return;
    const glaze = glazeById(glazeId || product.glaze) ? glazeId || product.glaze : product.glaze;
    const qty = Math.min(99, Math.max(1, Math.round(Number(quantity) || 1)));
    const key = `${product.id}|${glaze}`;
    const existing = cart.find((item) => item.key === key);
    if (existing) {
      existing.qty = Math.min(99, existing.qty + qty);
    } else {
      cart.push({
        key,
        id: product.id,
        name: product.name,
        price: product.price,
        glaze,
        image: productImage(product),
        qty,
      });
    }
    saveCart();
    renderCart();
    openCart();
  }

  function openCart(trigger) {
    const cartEl = doc.getElementById('cartDrawer');
    const scrim = doc.getElementById('cartScrim');
    if (!cartEl || !scrim) return;
    lastCartTrigger = trigger || lastCartTrigger;
    if (window.__obzhigSetMenu) window.__obzhigSetMenu(false);
    cartEl.classList.add('is-open');
    cartEl.setAttribute('aria-hidden', 'false');
    scrim.hidden = false;
    syncLock();
    window.setTimeout(() => $('[data-cart-close]')?.focus(), 120);
  }

  function closeCart() {
    const cartEl = doc.getElementById('cartDrawer');
    const scrim = doc.getElementById('cartScrim');
    if (!cartEl || !scrim) return;
    cartEl.classList.remove('is-open');
    cartEl.setAttribute('aria-hidden', 'true');
    scrim.hidden = true;
    syncLock();
    if (lastCartTrigger && typeof lastCartTrigger.focus === 'function') lastCartTrigger.focus();
  }

  function updateCartItem(key, delta) {
    const item = cart.find((entry) => entry.key === key);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) cart = cart.filter((entry) => entry.key !== key);
    if (item.qty > 99) item.qty = 99;
    saveCart();
    renderCart();
  }

  function removeCartItem(key) {
    cart = cart.filter((entry) => entry.key !== key);
    saveCart();
    renderCart();
  }

  /* ----------------------------------------------------------------------
     Product cards
     ---------------------------------------------------------------------- */

  function productCard(product) {
    const collection = collectionById(product.collection);
    const swatches = (product.variants || [])
      .slice(0, 4)
      .map((id) => {
        const variant = glazeById(id);
        return variant ? `<span class="swatch" style="--sw:${variant.hex}" title="${esc(variant.name)}"></span>` : '';
      })
      .join('');
    const meta = collection ? collection.name : product.type;
    const measure = product.volume || product.size || '';

    return `
      <article class="product-card">
        <div class="product-card__media">
          <a class="product-card__link" href="product.html?id=${encodeURIComponent(product.id)}" aria-label="${esc(product.name)}">
            <img class="product-card__image" src="${esc(productImage(product))}" alt="${esc(productAlt(product))}" loading="eager" decoding="async">
            ${product.badge ? `<span class="product-card__badge">${esc(product.badge)}</span>` : ''}
          </a>
          <button class="product-card__quick" type="button" data-add="${esc(product.id)}" data-glaze="${esc(product.glaze)}" aria-label="Добавить ${esc(product.name)} в корзину">+</button>
        </div>
        <div class="product-card__body">
          <div class="product-card__meta">
            <span>${esc(meta)}</span>
            <span>${esc(measure)}</span>
          </div>
          <h3 class="product-card__name"><a href="product.html?id=${encodeURIComponent(product.id)}">${esc(product.name)}</a></h3>
          <div class="product-card__bottom">
            <span class="price">${money(product.price)}</span>
            <span class="swatches" aria-label="Доступные глазури">${swatches}</span>
          </div>
        </div>
      </article>
    `;
  }

  async function renderFeatured() {
    const grid = doc.getElementById('featuredGrid');
    if (!grid) return;
    if (!DATA || !DATA.products.length) {
      grid.innerHTML = '<p class="loading">Каталог не загрузился. Обновите страницу.</p>';
      return;
    }
    const featured = DATA.products.filter((product) => product.featured).slice(0, 4);
    await preloadImages(featured.map(productImage));
    grid.innerHTML = featured.map(productCard).join('');
  }

  /* ----------------------------------------------------------------------
     Home: horizontal story and glaze picker
     ---------------------------------------------------------------------- */

  function initJourney() {
    const section = doc.getElementById('journey');
    const track = doc.getElementById('journeyTrack');
    if (!section || !track) return;

    const bar = doc.getElementById('journeyBar');
    const counter = doc.getElementById('journeyCounter');
    const panels = $$('.journey__panel', track);
    const total = panels.length;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;

    if (reduced) {
      if (bar) bar.style.width = '100%';
      if (counter) counter.textContent = `0${total} / 0${total}`;
      return;
    }

    const pad = (value) => String(value).padStart(2, '0');
    let range = 1;

    const measure = () => {
      range = Math.max(1, section.offsetHeight - window.innerHeight);
    };

    const update = () => {
      frame = 0;
      const viewport = track.parentElement;
      if (!viewport) return;
      const distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
      const top = section.getBoundingClientRect().top;
      const progress = Math.min(1, Math.max(0, -top / range));
      track.style.transform = `translate3d(${(-distance * progress).toFixed(2)}px, 0, 0)`;
      if (bar) bar.style.width = `${(progress * 100).toFixed(1)}%`;
      if (counter) {
        const index = Math.min(total, Math.floor(progress * (total - 1) + 0.55) + 1);
        counter.textContent = `${pad(index)} / ${pad(total)}`;
      }
    };

    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    measure();
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', () => {
      measure();
      schedule();
    });
  }

  function initGlazePicker() {
    const list = doc.getElementById('glazeList');
    const image = doc.getElementById('glazeImage');
    const caption = doc.getElementById('glazeSlideName');
    const link = doc.getElementById('glazeLink');
    if (!list || !image || !caption || !link || !DATA || !DATA.glazes.length) return;

    const choose = (id) => {
      const glaze = glazeById(id);
      if (!glaze) return;
      const product = DATA.products.find((item) => item.glaze === id) || DATA.products.find((item) => (item.variants || []).includes(id));
      const overrides = {
        moss: { src: 'public/img/glazes.jpg', alt: 'Чаши с зелёной и земляной глазурью' },
      };
      const source = overrides[id] || (product ? product.images[0] : null);
      if (source) {
        image.src = source.src;
        image.alt = source.alt || glaze.name;
      }
      caption.textContent = glaze.name;
      link.href = `shop.html?glaze=${encodeURIComponent(id)}`;
      $$('[data-home-glaze]', list).forEach((row) => {
        row.classList.toggle('is-active', row.dataset.homeGlaze === id);
      });
    };

    list.addEventListener('click', (event) => {
      const row = event.target.closest('[data-home-glaze]');
      if (row) choose(row.dataset.homeGlaze);
    });

    const preselected = $('[data-home-glaze].is-active', list) || $('[data-home-glaze]', list);
    if (preselected) choose(preselected.dataset.homeGlaze);
  }

  /* ----------------------------------------------------------------------
     Shop
     ---------------------------------------------------------------------- */

  async function initShop() {
    const grid = doc.getElementById('shopGrid');
    if (!grid) return;
    if (!DATA) {
      grid.innerHTML = '<p class="loading">Каталог не загрузился. Обновите страницу.</p>';
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const collectionIds = new Set(DATA.collections.map((collection) => collection.id));
    const glazeIds = new Set(DATA.glazes.map((glaze) => glaze.id));
    const sorts = new Set(['popular', 'price-asc', 'price-desc', 'name']);
    const state = {
      collection: collectionIds.has(params.get('collection')) ? params.get('collection') : 'all',
      glaze: glazeIds.has(params.get('glaze')) ? params.get('glaze') : 'all',
      sort: sorts.has(params.get('sort')) ? params.get('sort') : 'popular',
    };

    const collectionWrap = doc.getElementById('collectionChips');
    const glazeWrap = doc.getElementById('glazeChips');
    const sortSelect = doc.getElementById('sortSelect');
    const countEl = doc.getElementById('shopCount');
    const emptyEl = doc.getElementById('shopEmpty');

    if (collectionWrap) {
      collectionWrap.innerHTML = [
        `<button class="chip" type="button" data-collection="all">Всё</button>`,
        ...DATA.collections.map(
          (collection) =>
            `<button class="chip" type="button" data-collection="${esc(collection.id)}">${esc(collection.name)}</button>`,
        ),
      ].join('');
    }

    if (glazeWrap) {
      glazeWrap.innerHTML = [
        `<button class="chip" type="button" data-glaze="all">Все глазури</button>`,
        ...DATA.glazes.map(
          (glaze) =>
            `<button class="chip" type="button" data-glaze="${esc(glaze.id)}"><span class="chip__dot" style="--sw:${glaze.hex}"></span>${esc(glaze.name)}</button>`,
        ),
      ].join('');
    }

    if (sortSelect) sortSelect.value = state.sort;

    const syncChips = () => {
      $$('[data-collection]', collectionWrap || doc).forEach((chip) =>
        chip.classList.toggle('is-active', chip.dataset.collection === state.collection),
      );
      $$('[data-glaze]', glazeWrap || doc).forEach((chip) =>
        chip.classList.toggle('is-active', chip.dataset.glaze === state.glaze),
      );
    };

    const syncUrl = () => {
      const next = new URLSearchParams();
      if (state.collection !== 'all') next.set('collection', state.collection);
      if (state.glaze !== 'all') next.set('glaze', state.glaze);
      if (state.sort !== 'popular') next.set('sort', state.sort);
      const query = next.toString();
      window.history.replaceState(null, '', query ? `${window.location.pathname}?${query}` : window.location.pathname);
    };

    const filtered = () => {
      let items = DATA.products.slice();
      if (state.collection !== 'all') items = items.filter((product) => product.collection === state.collection);
      if (state.glaze !== 'all') items = items.filter((product) => (product.variants || []).includes(state.glaze));
      if (state.sort === 'price-asc') items.sort((a, b) => a.price - b.price);
      else if (state.sort === 'price-desc') items.sort((a, b) => b.price - a.price);
      else if (state.sort === 'name') items.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
      else items.sort((a, b) => (b.popular || 0) - (a.popular || 0));
      return items;
    };

    const render = () => {
      const items = filtered();
      syncChips();
      if (countEl) {
        countEl.textContent = `${items.length} ${plural(items.length, 'предмет', 'предмета', 'предметов')}`;
      }
      grid.innerHTML = items.map(productCard).join('');
      grid.hidden = items.length === 0;
      if (emptyEl) emptyEl.hidden = items.length !== 0;
    };

    collectionWrap?.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-collection]');
      if (!chip) return;
      state.collection = chip.dataset.collection;
      render();
      syncUrl();
    });

    glazeWrap?.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-glaze]');
      if (!chip) return;
      state.glaze = chip.dataset.glaze;
      render();
      syncUrl();
    });

    sortSelect?.addEventListener('change', () => {
      state.sort = sortSelect.value;
      render();
      syncUrl();
    });

    const reset = doc.getElementById('shopReset');
    reset?.addEventListener('click', () => {
      state.collection = 'all';
      state.glaze = 'all';
      state.sort = 'popular';
      if (sortSelect) sortSelect.value = 'popular';
      render();
      syncUrl();
    });

    await preloadImages(DATA.products.map(productImage));
    render();
  }

  /* ----------------------------------------------------------------------
     Product page
     ---------------------------------------------------------------------- */

  async function initProduct() {
    const mount = doc.getElementById('productPage');
    if (!mount) return;
    if (!DATA) {
      mount.innerHTML = '<div class="checkout-empty"><h2>Каталог не загрузился</h2><p>Обновите страницу или вернитесь в каталог.</p><a class="btn" href="shop.html">В каталог</a></div>';
      return;
    }

    const id = new URLSearchParams(window.location.search).get('id');
    const product = productById(id);
    if (!product) {
      mount.innerHTML = `
        <div class="checkout-empty">
          <p class="kicker">Предмет не найден</p>
          <h2>Такой вещи у нас нет</h2>
          <p>Возможно, она уже уехала к новому хозяину. Посмотрите, что есть в мастерской сейчас.</p>
          <a class="btn" href="shop.html">В каталог <span class="btn__arrow">→</span></a>
        </div>
      `;
      return;
    }

    doc.title = `${product.name} — ОБЖИГ`;
    const collection = collectionById(product.collection);
    const images = product.images && product.images.length ? product.images : [{ src: productImage(product), alt: productAlt(product) }];
    let selectedGlaze = product.glaze;
    let quantity = 1;

    const glazeOptions = (product.variants || [product.glaze]).map((glazeId) => {
      const glaze = glazeById(glazeId);
      if (!glaze) return '';
      return `
        <button class="glaze-option${glazeId === selectedGlaze ? ' is-active' : ''}" type="button" data-glaze-option="${esc(glaze.id)}" aria-pressed="${glazeId === selectedGlaze}">
          <span class="glaze-option__dot" style="--sw:${glaze.hex}"></span>${esc(glaze.name)}
        </button>
      `;
    }).join('');

    const related = DATA.products
      .filter((item) => item.id !== product.id && item.collection === product.collection)
      .slice(0, 3);
    if (related.length < 3) {
      DATA.products
        .filter((item) => item.id !== product.id && !related.includes(item))
        .slice(0, 3 - related.length)
        .forEach((item) => related.push(item));
    }

    await preloadImages([
      ...images.map((image) => image.src),
      ...related.map(productImage),
    ]);

    mount.innerHTML = `
      <div class="product">
        <div class="product__grid">
          <div class="gallery">
            <div class="gallery__main">
              <img id="galleryMain" src="${esc(images[0].src)}" alt="${esc(images[0].alt)}">
            </div>
            <div class="gallery__thumbs">
              ${images.map((image, index) => `
                <button class="gallery__thumb${index === 0 ? ' is-active' : ''}" type="button" data-thumb="${index}" aria-label="Показать фото ${index + 1}">
                  <img src="${esc(image.src)}" alt="" loading="eager">
                </button>
              `).join('')}
            </div>
          </div>
          <div class="pdp">
            <nav class="breadcrumbs" aria-label="Хлебные крошки">
              <a href="shop.html">Каталог</a><span>/</span>
              <a href="shop.html?collection=${encodeURIComponent(product.collection)}">${esc(collection ? collection.name : product.type)}</a><span>/</span>
              <span>${esc(product.name)}</span>
            </nav>
            <p class="kicker" style="margin-top:18px">${esc(product.type)} · ручная работа</p>
            <h1 class="pdp__title">${esc(product.name)}</h1>
            <p class="pdp__price">${money(product.price)}</p>
            <p class="pdp__short">${esc(product.short)}</p>
            <p class="pdp__desc">${esc(product.description)}</p>

            <p class="pdp__label">Глазурь</p>
            <div class="glaze-options" id="glazeOptions">${glazeOptions}</div>

            <div class="pdp__buy">
              <div class="qty">
                <button class="qty__btn" type="button" id="qtyMinus" aria-label="Уменьшить количество">−</button>
                <input class="qty__input" id="qtyInput" type="number" min="1" max="99" value="1" inputmode="numeric" aria-label="Количество">
                <button class="qty__btn" type="button" id="qtyPlus" aria-label="Увеличить количество">+</button>
              </div>
              <button class="btn" type="button" id="addToCart">В корзину <span class="btn__arrow">→</span></button>
            </div>
            <p class="pdp__note">Отправляем в течение 2–4 дней · бесплатная доставка от 5 000 ₽</p>

            <div class="accordion">
              <details>
                <summary>Материалы и уход</summary>
                <div class="accordion__body">
                  <p>${esc(product.material)}</p>
                  <p>${esc(product.care)}</p>
                </div>
              </details>
              <details>
                <summary>Размеры и вес</summary>
                <div class="accordion__body">
                  <p>${product.size ? `Размер: ${esc(product.size)}.` : ''}${product.volume ? ` Объём: ${esc(product.volume)}.` : ''}${product.weight ? ` Вес: ${esc(product.weight)}.` : ''}</p>
                  <p>Каждый предмет лепится вручную, поэтому размеры могут отличаться на 2–4 мм.</p>
                </div>
              </details>
              <details>
                <summary>Доставка и возврат</summary>
                <div class="accordion__body">
                  <p>Доставляем по России курьером или отдаём в Суздале по записи. Бесплатно от 5 000 ₽, иначе — 490 ₽.</p>
                  <p>Если предмет не подошёл, напишите нам в течение 7 дней. Демо: оплата и доставка не подключены.</p>
                </div>
              </details>
            </div>
          </div>
        </div>
      </div>
      <section class="related" aria-labelledby="relatedTitle">
        <div class="section__head">
          <div>
            <p class="kicker">Ещё из мастерской</p>
            <h2 class="h2" id="relatedTitle">С этим часто берут</h2>
          </div>
          <a class="link-arrow" href="shop.html?collection=${encodeURIComponent(product.collection)}">Вся коллекция <span>→</span></a>
        </div>
        <div class="product-grid">${related.map(productCard).join('')}</div>
      </section>
    `;

    const mainImage = doc.getElementById('galleryMain');
    $$('[data-thumb]').forEach((thumb) => {
      thumb.addEventListener('click', () => {
        const index = Number(thumb.dataset.thumb) || 0;
        const image = images[index];
        if (!image || !mainImage) return;
        mainImage.src = image.src;
        mainImage.alt = image.alt;
        $$('[data-thumb]').forEach((item) => item.classList.toggle('is-active', item === thumb));
      });
    });

    $$('[data-glaze-option]').forEach((button) => {
      button.addEventListener('click', () => {
        selectedGlaze = button.dataset.glazeOption;
        $$('[data-glaze-option]').forEach((item) => {
          const active = item === button;
          item.classList.toggle('is-active', active);
          item.setAttribute('aria-pressed', String(active));
        });
      });
    });

    const qtyInput = doc.getElementById('qtyInput');
    const setQty = (next) => {
      quantity = Math.min(99, Math.max(1, next));
      if (qtyInput) qtyInput.value = String(quantity);
    };
    doc.getElementById('qtyMinus')?.addEventListener('click', () => setQty(quantity - 1));
    doc.getElementById('qtyPlus')?.addEventListener('click', () => setQty(quantity + 1));
    qtyInput?.addEventListener('change', () => setQty(Number(qtyInput.value) || 1));

    doc.getElementById('addToCart')?.addEventListener('click', (event) => {
      addToCart(product.id, selectedGlaze, quantity);
      setQty(1);
      const button = event.currentTarget;
      button.blur();
    });
  }

  /* ----------------------------------------------------------------------
     Checkout
     ---------------------------------------------------------------------- */

  function initCheckout() {
    const grid = doc.getElementById('checkoutGrid');
    const empty = doc.getElementById('checkoutEmpty');
    const success = doc.getElementById('checkoutSuccess');
    const form = doc.getElementById('checkoutForm');
    if (!grid || !form) return;

    const itemsEl = doc.getElementById('checkoutItems');
    const subtotalEl = doc.getElementById('checkoutSubtotal');
    const shippingEl = doc.getElementById('checkoutShipping');
    const totalEl = doc.getElementById('checkoutTotal');
    const statusEl = doc.getElementById('checkoutStatus');
    const formWrap = doc.getElementById('checkoutFormWrap');
    const summaryEl = doc.getElementById('checkoutSummary');
    const emptyEl = doc.getElementById('checkoutEmpty');

    let orderPlaced = false;

    const deliveryValue = () => {
      const checked = form.querySelector('input[name="delivery"]:checked');
      return checked ? checked.value : 'courier';
    };

    const shippingCost = () => {
      if (!cart.length) return 0;
      if (deliveryValue() === 'pickup') return 0;
      return cartSubtotal() >= FREE_SHIPPING ? 0 : SHIPPING;
    };

    const renderSummary = () => {
      if (!cart.length) {
        if (grid) grid.hidden = true;
        if (emptyEl) emptyEl.hidden = false;
        if (success) success.hidden = true;
        return;
      }
      if (grid) grid.hidden = false;
      if (emptyEl) emptyEl.hidden = true;
      if (success) success.hidden = true;

      if (itemsEl) {
        itemsEl.innerHTML = cart.map((item) => `
          <div class="summary-item">
            <img class="summary-item__image" src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy">
            <div>
              <p class="summary-item__name">${esc(item.name)}</p>
              <p class="summary-item__meta">${glazeName(item.glaze) ? `Глазурь «${esc(glazeName(item.glaze))}» · ` : ''}${item.qty} шт.</p>
            </div>
            <span class="summary-item__price">${money(item.price * item.qty)}</span>
          </div>
        `).join('');
      }

      const subtotal = cartSubtotal();
      const shipping = shippingCost();
      if (subtotalEl) subtotalEl.textContent = money(subtotal);
      if (shippingEl) shippingEl.textContent = shipping === 0 ? 'Бесплатно' : money(shipping);
      if (totalEl) totalEl.textContent = money(subtotal + shipping);
    };

    doc.addEventListener('obzhig:cart', () => {
      if (!orderPlaced) renderSummary();
    });

    form.querySelectorAll('input[name="delivery"]').forEach((radio) => {
      radio.addEventListener('change', renderSummary);
    });

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const fieldOf = (control) => control.closest('.field') || control.closest('.consent');

    const clearInvalid = (control) => {
      const field = fieldOf(control);
      if (field) field.classList.remove('is-invalid');
      control.removeAttribute('aria-invalid');
    };

    form.querySelectorAll('input, select, textarea').forEach((control) => {
      control.addEventListener('input', () => clearInvalid(control));
      control.addEventListener('change', () => clearInvalid(control));
    });

    const validate = () => {
      let firstInvalid = null;
      const controls = Array.from(form.querySelectorAll('input, select, textarea'));
      controls.forEach((control) => {
        if (control.type === 'radio') return;
        let valid = true;
        if (control.type === 'checkbox') {
          valid = control.checked;
        } else if (control.hasAttribute('required') && !control.value.trim()) {
          valid = false;
        } else if (control.type === 'email' && control.value.trim() && !emailPattern.test(control.value.trim())) {
          valid = false;
        } else if (control.name === 'phone' && control.value.replace(/\D/g, '').length < 10) {
          valid = false;
        }
        const field = fieldOf(control);
        if (field) field.classList.toggle('is-invalid', !valid);
        if (valid) control.removeAttribute('aria-invalid');
        else {
          control.setAttribute('aria-invalid', 'true');
          if (!firstInvalid) firstInvalid = control;
        }
      });
      if (firstInvalid) {
        firstInvalid.focus();
        return false;
      }
      return true;
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!validate()) {
        if (statusEl) {
          statusEl.textContent = 'Проверьте выделенные поля.';
          statusEl.classList.remove('is-ok');
        }
        return;
      }
      if (statusEl) {
        statusEl.textContent = '';
        statusEl.classList.remove('is-ok');
      }

      const order = `ОБ-${Math.floor(1000 + Math.random() * 9000)}`;
      const orderEl = doc.getElementById('checkoutOrder');
      if (orderEl) orderEl.textContent = `Заказ ${order}`;
      orderPlaced = true;
      $$('.checkout__steps span').forEach((step, index) => step.classList.toggle('is-active', index === 2));
      if (success) success.hidden = false;
      if (grid) grid.hidden = true;
      if (formWrap) formWrap.hidden = true;
      if (summaryEl) summaryEl.hidden = true;
      cart = [];
      saveCart();
      renderCart();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      toast('Заказ оформлен — это демо, оплата не подключена.');
    });

    renderSummary();
  }

  /* ----------------------------------------------------------------------
     Newsletter
     ---------------------------------------------------------------------- */

  function bindNewsletter() {
    doc.addEventListener('submit', (event) => {
      const form = event.target.closest('.newsletter-form');
      if (!form) return;
      event.preventDefault();
      const input = form.querySelector('input[type="email"]');
      if (!input) return;
      const value = input.value.trim();
      if (!value || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
        toast('Проверьте адрес почты.');
        input.focus();
        return;
      }
      toast('Спасибо! Это демо: рассылка не подключена.');
      form.reset();
    });
  }

  /* ----------------------------------------------------------------------
     Global click / keyboard handling
     ---------------------------------------------------------------------- */

  function bindGlobal() {
    doc.addEventListener('click', (event) => {
      const add = event.target.closest('[data-add]');
      if (add) {
        event.preventDefault();
        addToCart(add.dataset.add, add.dataset.glaze, 1);
        return;
      }

      const open = event.target.closest('[data-cart-open]');
      if (open) {
        event.preventDefault();
        openCart(open);
        return;
      }

      if (event.target.closest('[data-cart-close]')) {
        event.preventDefault();
        closeCart();
        return;
      }

      if (event.target.closest('#cartScrim')) {
        closeCart();
        return;
      }

      const inc = event.target.closest('[data-cart-inc]');
      if (inc) {
        const item = inc.closest('[data-key]');
        if (item) updateCartItem(item.dataset.key, 1);
        return;
      }

      const dec = event.target.closest('[data-cart-dec]');
      if (dec) {
        const item = dec.closest('[data-key]');
        if (item) updateCartItem(item.dataset.key, -1);
        return;
      }

      const remove = event.target.closest('[data-cart-remove]');
      if (remove) {
        const item = remove.closest('[data-key]');
        if (item) removeCartItem(item.dataset.key);
      }
    });

    doc.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (doc.getElementById('cartDrawer')?.classList.contains('is-open')) {
        closeCart();
        return;
      }
      if (doc.getElementById('mobileMenu')?.classList.contains('is-open') && window.__obzhigSetMenu) {
        window.__obzhigSetMenu(false);
      }
    });

    const header = doc.getElementById('header');
    const hero = $('.hero');
    const onScroll = () => {
      header?.classList.toggle('is-scrolled', window.scrollY > 8);
      if (page === 'home' && header) {
        const threshold = hero ? Math.max(120, hero.offsetHeight - header.offsetHeight - 20) : window.innerHeight;
        header.classList.toggle('is-solid', window.scrollY > threshold);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
  }

  /* ----------------------------------------------------------------------
     Boot
     ---------------------------------------------------------------------- */

  async function loadData() {
    const response = await fetch('content/products.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('catalog');
    return response.json();
  }

  async function boot() {
    renderShell();
    loadCart();
    renderCart();
    bindMenu();
    bindGlobal();
    bindNewsletter();

    try {
      DATA = await loadData();
    } catch (error) {
      DATA = { glazes: [], collections: [], products: [] };
      toast('Каталог не загрузился. Обновите страницу.');
    }

    syncCartWithData();

    if (page === 'home') {
      await renderFeatured();
      initJourney();
      initGlazePicker();
    } else if (page === 'shop') await initShop();
    else if (page === 'product') await initProduct();
    else if (page === 'checkout') initCheckout();
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
