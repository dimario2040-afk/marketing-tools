import SectionHead from '../fx/SectionHead.jsx';
import Reveal from '../fx/Reveal.jsx';
import SpotlightCard from '../fx/SpotlightCard.jsx';

function Meter() {
  return (
    <div className="mt-6">
      <div className="flex items-center justify-between">
        <span className="mono text-[10px] uppercase tracking-[0.14em] text-white/50">порог 0,85</span>
        <span className="mono text-[10px] uppercase tracking-[0.14em] text-lime">0,97</span>
      </div>
      <div className="relative mt-2 h-[3px] rounded-full bg-white/10">
        <div className="absolute inset-y-0 left-0 w-[62%] rounded-full bg-white/25" />
        <div className="absolute inset-y-0 left-[62%] right-0 rounded-full bg-gradient-to-r from-lime/40 to-lime" />
        <span className="absolute -top-[3px] left-[62%] h-[9px] w-[1px] bg-white/50" />
        <span className="absolute -top-1 left-[86%] h-3 w-3 rounded-full border-2 border-lime bg-ink" />
      </div>
      <p className="mt-3 text-[11.5px] leading-relaxed text-white/55">
        Выше порога — автоматически. Ниже — уходит человеку с контекстом.
      </p>
    </div>
  );
}

function LogLines() {
  const lines = [
    ['09:41:02', 'письмо разобрано'],
    ['09:41:04', 'найдено 4 поля'],
    ['09:41:05', 'задача создана в 1С'],
  ];
  return (
    <ul className="mono mt-5 space-y-1.5 text-[10.5px]">
      {lines.map(([time, text]) => (
        <li key={time} className="flex gap-3 text-white/55">
          <span className="text-white/40">{time}</span>
          <span className="text-white/60">{text}</span>
        </li>
      ))}
    </ul>
  );
}

function RuleSnippet() {
  return (
    <pre className="mono mt-5 overflow-x-auto rounded-lg border border-white/10 bg-black/45 p-3 text-[10.5px] leading-relaxed text-white/60">
      <code>
        <span className="text-violet">if</span> tag == <span className="text-lime">«Финансы»</span>
        {'\n'}  <span className="text-violet">and</span> sum &gt; <span className="text-ice">100 000</span>
        {'\n'}  <span className="text-violet">then</span> route → 1С
      </code>
    </pre>
  );
}

function Toggle() {
  return (
    <div className="mt-6 flex items-center gap-3">
      <span className="relative h-6 w-11 rounded-full border border-lime/40 bg-lime/15">
        <span className="absolute right-[3px] top-[3px] h-4 w-4 rounded-full bg-lime" />
      </span>
      <span className="text-[12px] text-white/60">оплата — только с подтверждением</span>
    </div>
  );
}

function Sparkline() {
  return (
    <div className="mt-6">
      <svg viewBox="0 0 240 56" className="h-14 w-full" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c8ff3d" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#c8ff3d" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 44 L34 38 L68 41 L102 30 L136 33 L170 20 L204 17 L240 8 L240 56 L0 56 Z"
          fill="url(#spark)"
        />
        <path
          d="M0 44 L34 38 L68 41 L102 30 L136 33 L170 20 L204 17 L240 8"
          stroke="#c8ff3d"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="240" cy="8" r="2.5" fill="#c8ff3d" />
      </svg>
      <div className="mt-2 flex items-baseline justify-between">
        <span className="mono text-[10px] uppercase tracking-[0.14em] text-white/50">часы рутины / неделя</span>
        <span className="num text-[13px] text-lime">−38 ч</span>
      </div>
    </div>
  );
}

const CELLS = [
  {
    title: 'Порог уверенности',
    text: 'Модель не решает за вас. У каждого действия есть порог: ниже — задача уходит человеку.',
    visual: <Meter />,
    span: 'lg:col-span-3',
  },
  {
    title: 'Журнал, а не чёрный ящик',
    text: 'Каждый шаг записан: что пришло, что извлекли, куда ушло. Это же — основа для правил.',
    visual: <LogLines />,
    span: 'lg:col-span-3',
  },
  {
    title: 'Правила, а не магия',
    text: 'Маршрут описывается условиями, которые читает бизнес, а не только разработчик.',
    visual: <RuleSnippet />,
    span: 'lg:col-span-2',
  },
  {
    title: 'Человек в контуре',
    text: 'Опасные шаги требуют подтверждения. Его можно снять, когда накопится статистика.',
    visual: <Toggle />,
    span: 'lg:col-span-2',
  },
  {
    title: 'Метрика в деньгах',
    text: 'Считаем не «обработанные документы», а освобождённые часы и их стоимость.',
    visual: <Sparkline />,
    span: 'lg:col-span-2',
  },
];

export default function Bento() {
  return (
    <section aria-labelledby="bento-title" className="relative py-20 sm:py-28">
      <div className="wrap">
        <SectionHead
          index="05"
          label="Как это устроено"
          title="Предсказуемость важнее магии"
          side="Внутри — обычный конвейер: правила, пороги и журнал. Красивая демка бесполезна, если под ней нельзя объяснить решение."
        />
        <h2 id="bento-title" className="sr-only">
          Принципы работы конвейера
        </h2>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {CELLS.map((cell, i) => (
            <Reveal key={cell.title} delay={i * 0.05} className={cell.span}>
              <SpotlightCard className="card h-full p-6 sm:p-7" intensity={0.09}>
                <h3 className="font-display text-[16px] leading-snug text-white">{cell.title}</h3>
                <p className="mt-2.5 text-[13px] leading-relaxed text-white/55">{cell.text}</p>
                {cell.visual}
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
