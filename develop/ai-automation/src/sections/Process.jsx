import { useEffect, useRef, useState } from 'react';
import Reveal from '../fx/Reveal.jsx';
import SpotlightCard from '../fx/SpotlightCard.jsx';

const STEPS = [
  {
    n: '01',
    week: 'Неделя 1',
    title: 'Один процесс, а не «вся компания»',
    text: 'Берём самый дорогой по времени участок: входящая почта, первичка, заявки. Считаем базовую метрику — сколько часов в неделю он съедает сегодня.',
    out: ['карта процесса', 'базовая метрика', 'список узких мест'],
  },
  {
    n: '02',
    week: 'Неделя 2',
    title: 'Конвейер поверх ваших систем',
    text: 'Собираем разбор документа, извлечение полей, правила маршрутизации и черновик ответа. Подключаем вашу CRM и почту — без миграций и без «переезжайте к нам».',
    out: ['конвейер', 'правила', 'интеграции'],
  },
  {
    n: '03',
    week: 'Неделя 3',
    title: 'Продакшен с предохранителями',
    text: 'Включаем на реальном потоке с ручным подтверждением на опасных шагах. Дальше расширяем и снимаем ограничения по мере уверенности, а не по календарю.',
    out: ['продакшен', 'журнал действий', 'отчёт с эффектом'],
  },
];

export default function Process() {
  const [active, setActive] = useState(0);
  const cardRefs = useRef([]);

  useEffect(() => {
    const nodes = cardRefs.current.filter(Boolean);
    if (!nodes.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActive(Number(entry.target.dataset.index));
          }
        });
      },
      { rootMargin: '-46% 0px -46% 0px', threshold: 0 }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return (
    <section id="how" className="relative py-20 sm:py-28">
      <div className="wrap grid gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16">
        <div className="self-start lg:sticky lg:top-28">
          <p className="label">04 — Процесс</p>
          <h2 className="section-title mt-5 max-w-[16ch]">Три недели — и это уже работает</h2>
          <p className="lead mt-6 max-w-[26rem]">
            Не «внедрение на год». Один процесс, одна метрика, один срок. Если эффекта нет — вы это увидите на
            третьей неделе, а не в отчёте через полгода.
          </p>

          <div className="mt-10 flex items-center gap-4">
            <span className="num text-[13px] text-white">
              0{active + 1}
              <span className="text-white/50"> / 03</span>
            </span>
            <span className="relative h-px flex-1 bg-white/10">
              <span
                className="absolute inset-y-0 left-0 bg-lime transition-all duration-500 ease-out"
                style={{ width: `${((active + 1) / STEPS.length) * 100}%` }}
              />
            </span>
          </div>

          <ul className="mt-6 space-y-2.5">
            {STEPS.map((s, i) => (
              <li key={s.n}>
                <a
                  href={`#step-${s.n}`}
                  className={`mono flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] transition-colors ${
                    active === i ? 'text-white' : 'text-white/50 hover:text-white/60'
                  }`}
                >
                  <span
                    className={`h-1 w-1 rounded-full transition-colors ${
                      active === i ? 'bg-lime' : 'bg-white/25'
                    }`}
                  />
                  {s.week}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-5">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={0.04 * i}>
              <SpotlightCard
                as="article"
                id={`step-${s.n}`}
                className={`card scroll-mt-28 p-6 transition-colors duration-500 sm:p-7 ${
                  active === i ? 'border-lime/25 bg-panel/85' : ''
                }`}
                intensity={0.08}
              >
                <div
                  ref={(node) => {
                    cardRefs.current[i] = node;
                  }}
                  data-index={i}
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <span className={`num text-[13px] ${active === i ? 'text-lime' : 'text-white/50'}`}>{s.n}</span>
                    <span className="mono text-[10px] uppercase tracking-[0.18em] text-white/50">{s.week}</span>
                  </div>
                  <h3 className="mt-4 font-display text-[19px] leading-snug text-white sm:text-[21px]">{s.title}</h3>
                  <p className="mt-3 max-w-[46rem] text-[13.5px] leading-relaxed text-white/55">{s.text}</p>
                  <ul className="mt-5 flex flex-wrap gap-1.5">
                    {s.out.map((item) => (
                      <li
                        key={item}
                        className="mono rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10.5px] text-white/50"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
