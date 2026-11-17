# Поток — demo case (Project 1)

Demo landing for the AdMatic showcase: AI automation service for inbound requests.
Stack: **React 19 + Tailwind CSS 3 + Framer Motion**. Russian language, dark theme,
with a live interactive demo that parses an email into fields, route and reply —
all client-side, no backend.

The company, prices and email addresses are fictional. Market figures come from
public research (McKinsey, Forrester, KPMG, Smartsheet) and are labelled as such
in the UI.

## Run locally

```bash
cd develop/ai-automation
npm install
npm run dev
```

Vite prints a local URL (default http://localhost:5173).

```bash
npm run build     # production bundle into dist/
npm run preview   # serve the built bundle
npm run lint      # oxlint
```

## Notes

- Fonts are self-hosted from `public/fonts` (Manrope + Unbounded), shared with the
  main AdMatic site — no Google Fonts requests.
- `prefers-reduced-motion` disables counters and scroll motion.
