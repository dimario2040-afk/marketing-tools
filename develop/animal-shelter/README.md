# ТИХИЙ ДВОР — приют, контактный зоопарк и чайная (демо-кейс 10)

Одностраничный сайт частного приюта в Подмосковье. Животные ищут дом,
гости записываются на знакомство и на чай, донаты закрывают корм и лечение.
Статика без сборки: HTML + CSS + ванильный JS + JSON-контент + локальные фото.

```bash
npm start   # → http://localhost:4800
```

## Структура

```
index.html                 разметка, заголовки, формы
credits.html               страница авторов и лицензий фотографий
content/site.json          весь контент (коллекции)
content/photo-credits.json авторы, лицензии и ссылки на Wikimedia Commons
public/img/                локальные фотографии (Wikimedia Commons)
public/css/main.css        визуальный язык: лес, крем, глина, антиква
public/js/app.js           рендер из JSON, фильтры, модалки, формы
public/js/credits.js       рендер страницы кредитов
public/fonts/              Cormorant Garamond + Onest, самохостинг
server.js                  локальная статика
```

## CMS-модель

`content/site.json` — это набор коллекций, а не «текст в вёрстке». Любая
headless-CMS (Sanity, Strapi, Directus) может отдавать этот же JSON или
генерировать его из своих моделей. Соответствие:

| JSON | Модель CMS | Поля |
| --- | --- | --- |
| `site` | `Settings` (singleton) | name, kicker, tagline, description, phone, email, address, hours, closed, telegram, founded |
| `hero` | `Hero` (singleton) | kicker, title, titleAccent, lead, note, primary, secondary, badge, photo, photoAlt, photoCredit |
| `stats[]` | `Stat` | value, label |
| `why` | `Why` (singleton) + `WhyItem[]` | kicker, title, lead, items[{title,text,photo,photoAlt}], primary, secondary |
| `quote` | `Quote` (singleton) | text, author |
| `story` | `Story` (singleton) | kicker, title, paragraphs[], timeline[{year,text}], signature, photo, photoAlt |
| `animals.items[]` | `Animal` | id, name, kind (`cat/dog/rabbit/goat`), species, age, sex, palette, tagline, character, traits[], needs, story, photo, photoAlt, photoPosition |
| `zoo` | `Zoo` (singleton) | kicker, title, lead, price, priceShort, duration, slots, rules[], note, photo, photoAlt |
| `zoo.residents[]` | `Resident` | id, name, kind, species, age, palette, tagline, story, photo, photoAlt, photoPosition |
| `tea` | `TeaRoom` (singleton) | kicker, title, lead, price, priceShort, duration, slots, capacity, includes[], note, photo, photoAlt, formTitle, formLead, success |
| `donations` | `Donations` (singleton) + `DonationTier[]` | kicker, title, lead, progress{month,goal,collected,note}, tiers[{amount,title,note,tag}], custom, monthly, cta, note, mascot, mascotPhoto, mascotPhotoAlt, caption |
| `visit` | `Visit` (singleton) | kicker, title, lead, purposes[], submit, success, note |
| `review` | `Review` (singleton) | kicker, title, text, author, city, date, rating, photo, photoAlt |
| `faq.items[]` | `FaqItem` | q, a |
| `contacts` | `Contacts` (singleton) | kicker, title, route, mapLabel, note |
| `footer` | `Footer` (singleton) | disclaimer, credits, photo, photoAlt, creditsUrl, creditsLabel |

Фото — обычные URL/пути (`public/img/...`). В CMS это image-поля с
обязательным alt; `photoPosition` — CSS `object-position` для портретных
кадров. Авторы и лицензии лежат отдельно в `content/photo-credits.json`
и выводятся на `credits.html`.

## Фотографии

Все снимки — Wikimedia Commons, лицензии CC0 / CC BY / CC BY-SA. Это
свободные фото для демо, а не портреты реальных обитателей приюта;
это написано на `credits.html` и в футере. Чтобы заменить на съёмку
клиента:

1. положите файлы в `public/img/` с теми же именами;
2. обновите `photoAlt`/`photoPosition` в `content/site.json`;
3. обновите `content/photo-credits.json` или уберите ссылку на кредиты,
   если фото ваши.

## Формы и донаты

Сейчас это честное демо:

- `#visitForm` и `#teaForm` валидируют поля (имя, телефон, дата, согласие)
  и показывают успех, но ничего не отправляют и не сохраняют;
- донат-модалка собирает сумму, «свою сумму» и режим «раз в месяц»,
  затем показывает «платёж не подключён»;
- телеграм-кнопка в контактах честно говорит, что аккаунт не подключён.

Чтобы подключить:

1. **Формы.** В `public/js/app.js`, `setupForm()` замените `window.setTimeout`
   на `fetch(endpoint, { method: 'POST', body: JSON.stringify(...) })`.
2. **Донаты.** В `openDonate()` замените обработчик `#donateSubmit`
   на редирект в платёжный виджет. Сумма и `monthly` уже посчитаны.
3. **CMS.** Настройте вебхук/ISR, который пишет `content/site.json` или
   отдаёт его по URL; `app.js` читает файл относительным `fetch`.

## Технические заметки

- Ноль зависимостей и сборки; шрифты и фото локальные, внешних запросов нет.
- Один `content/site.json`; карточки, фильтры, FAQ и селекты животных
  строятся из него.
- Фото с `object-fit: cover` и `photoPosition`, чтобы не терять морды
  на портретных кадрах.
- Адаптив 390/768/1280, бургер-меню, `prefers-reduced-motion`,
  фокус-ловушка в модалках, `aria-live` у статусов форм.

## Честность

«Тихий двор», Аня и Миша, 42 животных, адрес, телефоны, цены и история —
вымышлены. Это портфолио-демо, а не действующий приют. Фото — стоковые
иллюстрации из Wikimedia Commons; донаты и формы ничего не списывают
и не отправляют.
