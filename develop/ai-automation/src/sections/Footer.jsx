import Marquee from '../fx/Marquee.jsx';

const LINKS = [
  ['Демо', '#demo'],
  ['Цифры', '#numbers'],
  ['Процесс', '#how'],
  ['Тарифы', '#pricing'],
];

export default function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.07] pt-14">
      <Marquee
        items={['поток', 'автоматизация', 'входящий поток', 'продакшен за 3 недели']}
        duration={58}
        itemClassName="bg-gradient-to-b from-white/30 to-white/[0.07] bg-clip-text font-display text-[13vw] leading-none text-transparent sm:text-[9vw]"
        separator=""
        className="pb-2"
      />

      <div className="wrap">
        <div className="grid gap-8 border-t border-white/10 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-[9px] bg-lime text-ink" aria-hidden="true">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 7h11" strokeLinecap="round" />
                  <path d="M4 12h16" strokeLinecap="round" />
                  <path d="M4 17h7" strokeLinecap="round" />
                </svg>
              </span>
              <span className="font-display text-[14px] text-white">поток</span>
            </div>
            <p className="mt-4 max-w-[22rem] text-[12px] leading-relaxed text-white/50">
              Демо-концепт для витрины AdMatic. Компания, тексты, тарифы и метрики вымышлены, кроме публичных
              исследований, на которые они ссылаются.
            </p>
          </div>

          <nav aria-label="Навигация в подвале">
            <h2 className="mono text-[10px] uppercase tracking-[0.18em] text-white/50">Разделы</h2>
            <ul className="mt-4 space-y-2">
              {LINKS.map(([label, href]) => (
                <li key={href}>
                  <a href={href} className="link-u text-[12.5px] text-white/55 hover:text-white">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="mono text-[10px] uppercase tracking-[0.18em] text-white/50">Источники цифр</h2>
            <ul className="mt-4 space-y-2 text-[12.5px] text-white/55">
              <li>McKinsey, State of AI</li>
              <li>Forrester TEI</li>
              <li>KPMG, 2026</li>
              <li>Smartsheet</li>
            </ul>
          </div>

          <div>
            <h2 className="mono text-[10px] uppercase tracking-[0.18em] text-white/50">Связь</h2>
            <ul className="mt-4 space-y-2 text-[12.5px]">
              <li>
                <a href="mailto:hi@potok.demo" className="link-u text-white/70 hover:text-white">
                  hi@potok.demo
                </a>
              </li>
              <li>
                <a href="tel:+74951234567" className="link-u text-white/70 hover:text-white">
                  +7 495 123-45-67
                </a>
              </li>
              <li className="text-white/50">Москва, Пресненская наб., 12</li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 py-6 text-[11px] text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 «Поток». Демонстрационный проект.</p>
          <p className="mono uppercase tracking-[0.14em]">сделано для витрины AdMatic</p>
        </div>
      </div>
    </footer>
  );
}
