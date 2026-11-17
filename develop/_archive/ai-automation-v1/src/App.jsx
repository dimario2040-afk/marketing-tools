import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion, animate, AnimatePresence } from 'framer-motion';

/* ───────────────────────────────  helpers  ─────────────────────────────── */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function useCounter(to, { duration = 1.4, decimals = 0 } = {}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  const [value, setValue] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setValue(to);
      return;
    }
    const controls = animate(0, to, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setValue(v),
    });
    return () => controls.stop();
  }, [inView, to, duration, reduced]);

  return [ref, decimals ? value.toFixed(decimals) : Math.round(value).toLocaleString('ru-RU')];
}

const reveal = {
  hidden: { opacity: 0, y: 24 },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] },
  }),
};

/* ───────────────────────────────  nav  ─────────────────────────────── */

function Nav() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const links = [
    ['Демо', '#demo'],
    ['Цифры', '#numbers'],
    ['Как работает', '#how'],
    ['Тарифы', '#pricing'],
  ];

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        solid ? 'border-b border-white/10 bg-ink/80 backdrop-blur-xl' : 'border-b border-transparent'
      }`}
    >
      <div className="wrap flex h-16 items-center justify-between">
        <a href="#top" className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-lime text-[13px] font-black text-ink">П</span>
          <span className="font-display text-[15px] tracking-tight text-white">поток</span>
        </a>
        <nav className="hidden items-center gap-7 md:flex">
          {links.map(([label, href]) => (
            <a key={href} href={href} className="text-[13px] text-white/55 transition hover:text-white">
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <a href="#demo" className="hidden text-[13px] text-white/60 transition hover:text-white sm:block">
            Смотреть демо
          </a>
          <a href="#cta" className="btn-primary !px-5 !py-2.5 text-[13px]">
            Пилот за 3 недели
          </a>
        </div>
      </div>
    </header>
  );
}

/* ───────────────────────────────  hero  ─────────────────────────────── */

function Hero() {
  return (
    <section id="top" className="relative overflow-hidden pb-16 pt-32 sm:pt-40">
      <div className="grid-bg absolute inset-0 -z-10" />
      <div className="glow absolute inset-x-0 top-0 -z-10 h-[620px] blur-2xl" />

      <div className="wrap">
        <motion.span className="eyebrow" variants={reveal} initial="hidden" animate="show">
          <span className="h-1.5 w-1.5 rounded-full bg-lime" />
          Внедряем, а не продаём лицензии
        </motion.span>

        <motion.h1
          variants={reveal}
          custom={1}
          initial="hidden"
          animate="show"
          className="mt-6 max-w-4xl font-display text-[38px] leading-[1.05] tracking-[-0.02em] sm:text-6xl lg:text-7xl"
        >
          Рутина уходит.
          <br />
          <span className="text-white/35">Остаётся работа.</span>
        </motion.h1>

        <motion.p
          variants={reveal}
          custom={2}
          initial="hidden"
          animate="show"
          className="mt-7 max-w-xl text-[15px] leading-relaxed text-white/55 sm:text-base"
        >
          Поток читает входящие письма, заявки и документы, вытаскивает из них поля, раскладывает по вашим
          процессам и пишет ответ. Без замены CRM и без «пилота ради пилота».
        </motion.p>

        <motion.div
          variants={reveal}
          custom={3}
          initial="hidden"
          animate="show"
          className="mt-9 flex flex-wrap items-center gap-3"
        >
          <a href="#demo" className="btn-primary">
            Попробовать на своей заявке
          </a>
          <a href="#numbers" className="btn-ghost">
            Сначала цифры
          </a>
        </motion.div>

        <motion.div
          variants={reveal}
          custom={4}
          initial="hidden"
          animate="show"
          className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-line bg-white/10 sm:grid-cols-3"
        >
          {[
            ['3 недели', 'от созвона до первого процесса в продакшене'],
            ['0 замен', 'работаем поверх вашей CRM и почты'],
            ['1 метрика', 'экономим часы, считаем в деньгах'],
          ].map(([big, small]) => (
            <div key={big} className="bg-ink/80 px-5 py-5">
              <div className="font-display text-lg text-white">{big}</div>
              <div className="mt-1 text-[12.5px] leading-snug text-white/45">{small}</div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

/* ───────────────────────────────  live demo  ─────────────────────────────── */

const SCENARIOS = [
  {
    test: /(сч[её]т|оплат|плат[её]ж|акт|сверк|договор|ндс|инвойс|смет)/i,
    tag: 'Финансы',
    confidence: 0.97,
    route: '1С → бухгалтерия',
    sla: 'до 4 часов',
    fields: [
      ['Документ', 'Счёт на оплату'],
      ['Сумма', '184 000 ₽'],
      ['Контрагент', 'ООО «Северный ветер»'],
      ['Срок', 'до 14.11'],
    ],
    reply:
      'Добрый день! Счёт №184-А от 12.11 получен, сумма 184 000 ₽, сверен с договором №17/2026. Передали в бухгалтерию, плановая дата оплаты — 14.11. Подтверждение пришлём на этот адрес.',
    actions: ['Создана задача в 1С', 'Приложен PDF к сделке', 'Поставлен срок оплаты'],
  },
  {
    test: /(брак|дефект|не работает|сломал|гарант|возврат|претенз|слома)/i,
    tag: 'Претензия',
    confidence: 0.94,
    route: 'Сервис → старший инженер',
    sla: 'до 1 часа',
    fields: [
      ['Тип обращения', 'Гарантийный случай'],
      ['Товар', 'Партия 22-Б'],
      ['Приоритет', 'Высокий'],
      ['Клиент', 'ООО «Гранит»'],
    ],
    reply:
      'Добрый день! Зафиксировали обращение по партии 22-Б, присвоили приоритет «высокий». Старший инженер свяжется с вами в течение часа и согласует выезд. Номер обращения — SR-4471.',
    actions: ['Создан тикет SR-4471', 'Уведомлён старший инженер', 'Запрошены фото дефекта'],
  },
  {
    test: /(цен[аы]|стоимост|коммерческ|кп|предложен|тариф|купить|заказать|прайс)/i,
    tag: 'Продажи',
    confidence: 0.91,
    route: 'amoCRM → менеджер',
    sla: 'до 15 минут',
    fields: [
      ['Намерение', 'Запрос КП'],
      ['Продукт', 'Поток.Команда'],
      ['Объём', '40 сотрудников'],
      ['Источник', 'Письмо'],
    ],
    reply:
      'Добрый день! Спасибо за интерес. Для 40 сотрудников подходит тариф «Команда» — 1 900 ₽ за место в месяц при годовой оплате. Прикладываю КП и короткое демо на 20 минут. Когда удобно созвониться?',
    actions: ['Сделка создана в amoCRM', 'Отправлено КП', 'Задача менеджеру на завтра'],
  },
  {
    test: /.*/,
    tag: 'Прочее',
    confidence: 0.78,
    route: 'Общая очередь → оператор',
    sla: 'до 8 часов',
    fields: [
      ['Тип обращения', 'Не классифицировано'],
      ['Приоритет', 'Обычный'],
      ['Язык', 'Русский'],
      ['Вложение', 'нет'],
    ],
    reply:
      'Добрый день! Письмо получено и передано оператору. Уточните, пожалуйста, номер договора или название компании — так мы ответим быстрее.',
    actions: ['Письмо в общей очереди', 'Запрошены уточнения', 'SLA 8 часов'],
  },
];

const DEMO_SAMPLE =
  'Здравствуйте! Пришёл счёт №184-А на 184 000 ₽ по договору №17/2026, сверьте с актом и подтвердите дату оплаты до 14.11. Вложение: schet-184.pdf';

const STEPS = ['Разбор письма', 'Извлечение полей', 'Классификация', 'Маршрут и ответ'];

function LiveDemo() {
  const [text, setText] = useState(DEMO_SAMPLE);
  const [phase, setPhase] = useState('idle'); // idle | running | done
  const [step, setStep] = useState(-1);
  const [result, setResult] = useState(null);
  const [typed, setTyped] = useState('');
  const runId = useRef(0);

  async function run() {
    const id = ++runId.current;
    const scenario = SCENARIOS.find((s) => s.test.test(text)) || SCENARIOS[SCENARIOS.length - 1];

    setPhase('running');
    setResult(null);
    setTyped('');
    setStep(0);

    for (let i = 0; i < STEPS.length; i++) {
      setStep(i);
      await sleep(620);
      if (runId.current !== id) return;
    }

    setResult(scenario);
    setPhase('done');
    setStep(STEPS.length);

    const full = scenario.reply;
    for (let i = 1; i <= full.length; i++) {
      if (runId.current !== id) return;
      setTyped(full.slice(0, i));
      if (i % 3 === 0) await sleep(12);
    }
  }

  function reset() {
    runId.current++;
    setPhase('idle');
    setStep(-1);
    setResult(null);
    setTyped('');
  }

  return (
    <section id="demo" className="relative py-24">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <span className="eyebrow">Живое демо</span>
            <h2 className="mt-4 max-w-xl font-display text-3xl leading-tight tracking-tight sm:text-4xl">
              Вставьте письмо — увидите, что с ним сделает Поток
            </h2>
          </div>
          <p className="max-w-sm text-[13.5px] leading-relaxed text-white/45">
            Всё считается прямо в браузере на упрощённой модели. В продукте на этом месте — ваш LLM-контур,
            ваши правила и ваша CRM.
          </p>
        </div>

        <div className="mt-10 grid gap-4 lg:grid-cols-[1.05fr_1fr]">
          {/* input */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-white/35">
              <span>Входящее письмо</span>
              <button onClick={reset} className="tracking-normal text-white/45 transition hover:text-white">
                сбросить
              </button>
            </div>
            <textarea
              aria-label="Текст входящей заявки"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (phase === 'done') reset();
              }}
              rows={7}
              spellCheck={false}
              className="mt-4 w-full resize-none rounded-2xl border border-white/10 bg-black/40 p-4 text-[13.5px] leading-relaxed text-white/80 outline-none transition focus:border-lime/60"
            />
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {[
                ['Счёт / оплата', DEMO_SAMPLE],
                [
                  'Гарантия',
                  'Добрый день, партия 22-Б пришла с дефектом, три блока не работают. Нужен выезд по гарантии, фото прикладываю.',
                ],
                [
                  'Запрос КП',
                  'Интересует автоматизация обработки заявок на 40 сотрудников, пришлите коммерческое предложение и тарифы.',
                ],
              ].map(([label, sample]) => (
                <button
                  key={label}
                  onClick={() => {
                    setText(sample);
                    reset();
                  }}
                  className="rounded-full border border-white/10 px-3 py-1.5 text-[12px] text-white/55 transition hover:border-white/30 hover:text-white"
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              onClick={run}
              disabled={phase === 'running' || !text.trim()}
              className="btn-primary mt-5 w-full disabled:cursor-not-allowed disabled:opacity-40"
            >
              {phase === 'running' ? 'Обрабатываю…' : 'Разобрать заявку'}
            </button>
          </div>

          {/* pipeline */}
          <div className="card relative overflow-hidden p-5 sm:p-6">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-white/35">
              <span>Конвейер</span>
              <span className={phase === 'done' ? 'text-lime' : 'text-white/30'}>
                {phase === 'done' ? 'готово' : phase === 'running' ? 'в работе' : 'ожидание'}
              </span>
            </div>

            <ol className="mt-4 space-y-2">
              {STEPS.map((label, i) => {
                const active = phase === 'running' && step === i;
                const done = step > i;
                return (
                  <li
                    key={label}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-[13px] transition-all duration-300 ${
                      active
                        ? 'border-lime/40 bg-lime/5 text-white'
                        : done
                          ? 'border-white/10 bg-white/[0.03] text-white/70'
                          : 'border-transparent text-white/30'
                    }`}
                  >
                    <span
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] ${
                        done ? 'bg-lime text-ink' : active ? 'bg-lime/20 text-lime' : 'bg-white/5 text-white/30'
                      }`}
                    >
                      {done ? '✓' : i + 1}
                    </span>
                    <span className="flex-1">{label}</span>
                    {active && <span className="h-1.5 w-1.5 animate-ping rounded-full bg-lime" />}
                  </li>
                );
              })}
            </ol>

            <AnimatePresence>
              {result && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.45 }}
                  className="mt-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="rounded-full bg-lime/15 px-2.5 py-1 font-semibold text-lime">{result.tag}</span>
                    <span className="text-white/40">уверенность {Math.round(result.confidence * 100)}%</span>
                    <span className="text-white/20">·</span>
                    <span className="text-white/40">{result.route}</span>
                    <span className="text-white/20">·</span>
                    <span className="text-white/40">SLA {result.sla}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10">
                    {result.fields.map(([k, v]) => (
                      <div key={k} className="bg-black/40 px-3 py-2">
                        <div className="text-[10px] uppercase tracking-[0.14em] text-white/30">{k}</div>
                        <div className="mt-0.5 truncate text-[12.5px] text-white/80">{v}</div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-white/30">Черновик ответа</div>
                    <p className="mt-1.5 min-h-[64px] text-[12.5px] leading-relaxed text-white/70">
                      {typed}
                      {typed.length < result.reply.length && <span className="ml-0.5 inline-block h-3 w-px animate-pulse bg-lime" />}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {result.actions.map((a) => (
                      <span key={a} className="rounded-md border border-white/10 px-2 py-1 text-[11px] text-white/45">
                        {a}
                      </span>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {!result && (
              <p className="mt-6 text-[12.5px] leading-relaxed text-white/30">
                Нажмите «Разобрать заявку» — конвейер покажет, какие поля извлекаются, куда уходит задача и что
                получит отправитель.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────────  numbers  ─────────────────────────────── */

function Stat({ value, suffix, decimals, label, source }) {
  const [ref, shown] = useCounter(value, { decimals });
  return (
    <div ref={ref} className="border-t border-white/10 pt-5">
      <div className="font-display text-[34px] leading-none tracking-tight text-white sm:text-[42px]">
        {shown}
        <span className="text-lime">{suffix}</span>
      </div>
      <p className="mt-3 max-w-[15rem] text-[13px] leading-snug text-white/55">{label}</p>
      <p className="mt-2 text-[11px] uppercase tracking-[0.12em] text-white/25">{source}</p>
    </div>
  );
}

function Numbers() {
  return (
    <section id="numbers" className="relative py-24">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="max-w-lg font-display text-3xl leading-tight tracking-tight sm:text-4xl">
            Рынок уже всё решил. Вопрос — как дойти до эффекта
          </h2>
          <p className="max-w-sm text-[13.5px] leading-relaxed text-white/45">
            Цифры ниже — не наши. Это публичные исследования, по которым видно: внедрений много, измеримого
            результата — меньше.
          </p>
        </div>

        <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <Stat value={66} suffix="%" label="организаций автоматизировали хотя бы одну функцию" source="McKinsey" />
          <Stat value={25} suffix="%" label="рабочей недели уходит на ручную рутину" source="Smartsheet" />
          <Stat value={248} suffix="%" label="ROI платформ автоматизации за три года" source="Forrester TEI" />
          <Stat value={54} suffix="%" label="крупных компаний внедряют ИИ-агентов" source="KPMG, 2026" />
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────────  gap  ─────────────────────────────── */

function Gap() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-100px' });
  const bars = [
    ['Используют ИИ хоть где-то', 88, 'bg-white/25'],
    ['Видят измеримый эффект в деньгах', 39, 'bg-lime'],
  ];

  return (
    <section className="relative py-24">
      <div className="wrap grid gap-12 lg:grid-cols-2 lg:items-center">
        <div>
          <span className="eyebrow">Проблема</span>
          <h2 className="mt-4 max-w-md font-display text-3xl leading-tight tracking-tight sm:text-4xl">
            Почему пилоты не доезжают до продакшена
          </h2>
          <p className="mt-5 max-w-md text-[14px] leading-relaxed text-white/55">
            Ломается не модель. Ломается процесс, к которому её прикрутили: нет владельца, нет метрики, нет
            стыка с CRM. Мы начинаем с процесса и метрики, а модель ставим внутрь — поэтому первый результат
            видно на третьей неделе, а не «когда-нибудь».
          </p>
        </div>

        <div ref={ref} className="card p-6 sm:p-8">
          <div className="space-y-7">
            {bars.map(([label, value, color], i) => (
              <div key={label}>
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="text-white/60">{label}</span>
                  <span className="font-display text-lg text-white">
                    {inView ? value : 0}%
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/8">
                  <motion.div
                    className={`h-full rounded-full ${color}`}
                    initial={{ width: 0 }}
                    animate={{ width: inView ? `${value}%` : 0 }}
                    transition={{ duration: 1.1, delay: 0.15 * i, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-7 text-[11.5px] leading-relaxed text-white/30">
            Разрыв между «используем ИИ» и «ИИ окупился» стабильно воспроизводится в исследованиях McKinsey,
            PwC, Deloitte и MIT.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────────  how  ─────────────────────────────── */

const HOW = [
  {
    n: '01',
    title: 'Неделя 1. Один процесс',
    text: 'Берём самый дорогой по времени участок: входящая почта, первичка, заявки. Считаем базовую метрику — сколько часов в неделю он съедает сегодня.',
  },
  {
    n: '02',
    title: 'Неделя 2. Конвейер',
    text: 'Собираем разбор документа, извлечение полей, правила маршрутизации и черновик ответа. Подключаем вашу CRM и почту, без миграций.',
  },
  {
    n: '03',
    title: 'Неделя 3. Продакшен',
    text: 'Включаем на реальном потоке с ручным подтверждением на опасных шагах. Дальше — расширяем и снимаем ограничения по мере уверенности.',
  },
];

function How() {
  return (
    <section id="how" className="relative py-24">
      <div className="wrap">
        <h2 className="max-w-xl font-display text-3xl leading-tight tracking-tight sm:text-4xl">
          Три недели — и это уже работает
        </h2>
        <div className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-line bg-white/10 md:grid-cols-3">
          {HOW.map((s, i) => (
            <motion.div
              key={s.n}
              variants={reveal}
              custom={i}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-60px' }}
              className="bg-panel/80 p-6 sm:p-7"
            >
              <div className="font-display text-[13px] text-lime">{s.n}</div>
              <h3 className="mt-4 text-[17px] font-semibold leading-snug">{s.title}</h3>
              <p className="mt-3 text-[13.5px] leading-relaxed text-white/50">{s.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────────  integrations  ─────────────────────────────── */

const TOOLS = ['amoCRM', 'Битрикс24', '1С', 'Telegram', 'Google Sheets', 'Slack', 'Jira', 'PostgreSQL', 'Notion', 'МойСклад'];

function Integrations() {
  return (
    <section className="relative py-16">
      <div className="wrap">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="mr-2 text-[11px] uppercase tracking-[0.16em] text-white/30">Работает поверх</span>
          {TOOLS.map((t) => (
            <span
              key={t}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[12.5px] text-white/60"
            >
              {t}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────────  pricing  ─────────────────────────────── */

const PLANS = [
  {
    name: 'Пилот',
    price: '0 ₽',
    note: 'первые 2 недели',
    features: ['1 процесс', 'до 500 документов', 'ручное подтверждение шагов', 'отчёт с метрикой'],
    cta: 'Обсудить пилот',
    accent: false,
  },
  {
    name: 'Команда',
    price: '1 900 ₽',
    note: 'за место в месяц, при оплате за год',
    features: ['до 5 процессов', 'без лимита документов', 'интеграции CRM и почты', 'SLA 4 часа', 'ежемесячный разбор метрик'],
    cta: 'Считать стоимость',
    accent: true,
  },
  {
    name: 'Контур',
    price: 'по запросу',
    note: 'выделенный контур',
    features: ['on-premise или приватное облако', 'своя модель и правила', 'аудит и журналирование', 'выделенная команда'],
    cta: 'Запросить',
    accent: false,
  },
];

function Pricing() {
  return (
    <section id="pricing" className="relative py-24">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="max-w-lg font-display text-3xl leading-tight tracking-tight sm:text-4xl">
            Платите за процесс, а не за токены
          </h2>
          <p className="max-w-xs text-[13px] leading-relaxed text-white/40">
            Цены демонстрационные: это витрина концепта, а не действующий прайс.
          </p>
        </div>

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {PLANS.map((p, i) => (
            <motion.div
              key={p.name}
              variants={reveal}
              custom={i}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-60px' }}
              className={`card flex flex-col p-6 ${p.accent ? 'border-lime/35 bg-lime/[0.04]' : ''}`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold">{p.name}</h3>
                {p.accent && (
                  <span className="rounded-full bg-lime px-2 py-0.5 text-[10px] font-bold text-ink">
                    чаще всего выбирают
                  </span>
                )}
              </div>
              <div className="mt-5 font-display text-3xl tracking-tight">{p.price}</div>
              <div className="mt-1 text-[11.5px] text-white/35">{p.note}</div>
              <ul className="mt-6 flex-1 space-y-2.5">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2 text-[13px] text-white/60">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-lime" />
                    {f}
                  </li>
                ))}
              </ul>
              <a href="#cta" className={`mt-7 ${p.accent ? 'btn-primary' : 'btn-ghost'} w-full`}>
                {p.cta}
              </a>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────────  faq  ─────────────────────────────── */

const FAQ = [
  [
    'Это заменит наших сотрудников?',
    'Нет. Конвейер снимает разбор и разметку, решение остаётся за человеком. На старте опасные шаги — оплата, юридические ответы — идут с подтверждением.',
  ],
  [
    'Нужно ли отдавать данные наружу?',
    'Зависит от тарифа. «Контур» работает в вашем облаке или на вашем железе, тогда данные не покидают периметр. В облачных тарифах используем шифрование и не храним документы дольше обработки.',
  ],
  [
    'Что если модель ошибётся?',
    'Каждое действие имеет порог уверенности: ниже порога — уходит человеку. Ошибки попадают в журнал и превращаются в правила, а не в «так получилось».',
  ],
  [
    'Сколько это стоит в деньгах?',
    'Считаем до старта: часы на процесс × стоимость часа × частота. Если экономия не перекрывает стоимость с запасом — мы честно говорим, что внедрять нечего.',
  ],
];

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section className="relative py-24">
      <div className="wrap grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <h2 className="font-display text-3xl leading-tight tracking-tight sm:text-4xl">Вопросы, которые задают до сделки</h2>
        <div className="divide-y divide-white/10 border-y border-white/10">
          {FAQ.map(([q, a], i) => (
            <div key={q}>
              <button
                onClick={() => setOpen(open === i ? -1 : i)}
                className="flex w-full items-center justify-between gap-6 py-4 text-left text-[14.5px] text-white/85 transition hover:text-white"
              >
                {q}
                <span className={`text-white/35 transition-transform duration-300 ${open === i ? 'rotate-45' : ''}`}>+</span>
              </button>
              <div
                className="grid transition-all duration-300"
                style={{ gridTemplateRows: open === i ? '1fr' : '0fr' }}
              >
                <div className="overflow-hidden">
                  <p className="pb-5 pr-10 text-[13.5px] leading-relaxed text-white/50">{a}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────────  cta + footer  ─────────────────────────────── */

function Cta() {
  return (
    <section id="cta" className="relative overflow-hidden py-28">
      <div className="glow absolute inset-0 -z-10 opacity-70" />
      <div className="wrap text-center">
        <h2 className="mx-auto max-w-2xl font-display text-3xl leading-tight tracking-tight sm:text-5xl">
          Покажите один процесс, который съедает больше всего времени
        </h2>
        <p className="mx-auto mt-5 max-w-md text-[14px] leading-relaxed text-white/50">
          За 30 минут разберём его и скажем честно: есть ли что автоматизировать и сколько это сэкономит.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <a href="mailto:hi@potok.demo" className="btn-primary">
            Записаться на разбор
          </a>
          <a href="#demo" className="btn-ghost">
            Покрутить демо
          </a>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-white/10 py-10">
      <div className="wrap flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-lime text-[11px] font-black text-ink">П</span>
          <span className="font-display text-[13px] text-white/70">поток</span>
        </div>
        <p className="text-[11.5px] text-white/30">
          Демо-концепт для витрины AdMatic. Цифры — из публичных исследований (McKinsey, Forrester, KPMG,
          Smartsheet). Компания и цены вымышлены.
        </p>
      </div>
    </footer>
  );
}

/* ───────────────────────────────  app  ─────────────────────────────── */

export default function App() {
  return (
    <div className="noise relative min-h-screen overflow-x-hidden">
      <Nav />
      <main>
        <Hero />
        <LiveDemo />
        <Numbers />
        <Gap />
        <How />
        <Integrations />
        <Pricing />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </div>
  );
}
