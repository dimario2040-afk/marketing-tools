# «Белая линия» — demo case (Project 6)

Demo site for the AdMatic showcase: a Moscow dental network.
Stack: **Node.js + Express + EJS**, server-rendered, SEO-friendly.

The brief for this case was speed, clean typography and large doctor portraits.
The build leans into the first two: one CSS file, system fonts, zero JavaScript,
zero images — the doctor cards use designed typographic portrait panels instead
of stock photos, which is the slot where real clinic photography drops in.

## Run locally

```bash
cd develop/dental-network
npm install
npm start
```

→ http://localhost:4300

`npm run dev` restarts on file changes.

## Pages

| Path | Page |
| --- | --- |
| `/` | главная: hero, подбор по симптому, услуги, этапы, врачи, технологии, отзывы, FAQ, адреса |
| `/uslugi` | услуги подробно, с якорями на каждую |
| `/ceny` | прайс-лист |
| `/vrachi` | профили врачей |
| `/o-klinike` | о клинике, технологии, путь пациента |
| `/kontakty` | четыре клиники, маршруты |
| `/zapis` | запись (POST /zapis, без хранения данных) |
| `/sitemap.xml` | карта сайта |

## Content

Prices are modelled on the public 2026 price lists of Moscow dental networks:
hygiene from 9 500 ₽, caries from 9 500 ₽, Osstem implant from 27 500 ₽,
Straumann from 50 000 ₽, orthodontics from 22 300 ₽, all-on-4 at 129 900 ₽,
CT at 1 500–3 000 ₽, consultation free.

Everything else — the clinic name, doctors, reviews, addresses and phone
numbers — is invented for the demo. Replace `src/data/site.js` with real
content before showing it to anyone as a live clinic site.

## What to swap for production

1. **Photos.** Doctor portraits are `portrait--*` gradient panels in
   `public/css/main.css`; put `<img>` in `views/partials/...` and drop the
   variants once real 4:5 photography exists.
2. **Booking.** `POST /zapis` validates and renders a confirmation page.
   Wire it to a CRM or mailer.
3. **Domain.** `https://white-line.demo` appears in canonicals, `sitemap.xml`
   and `robots.txt` — point it at the real domain.
