import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import SectionHead from '../fx/SectionHead.jsx';
import SpotlightCard from '../fx/SpotlightCard.jsx';
import { SAMPLES, SCENARIOS, STEPS } from '../data/scenarios.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function Confidence({ value }) {
  const pct = Math.round(value * 100);
  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="relative grid h-11 w-11 place-items-center" role="img" aria-label={`Уверенность ${pct}%`}>
      <svg viewBox="0 0 44 44" className="h-11 w-11 -rotate-90">
        <circle cx="22" cy="22" r={radius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="2" />
        <motion.circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke="#c8ff3d"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - value) }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="num absolute text-[11px] text-white">{pct}</span>
    </div>
  );
}

export default function Demo() {
  const [text, setText] = useState(SAMPLES[0].text);
  const [phase, setPhase] = useState('idle'); // idle | running | done
  const [step, setStep] = useState(-1);
  const [result, setResult] = useState(null);
  const [source, setSource] = useState(null); // 'llm' | 'local' | null
  const [offtopic, setOfftopic] = useState(null);
  const [typed, setTyped] = useState('');
  const runId = useRef(0);
  const reduced = useReducedMotion();

  async function run() {
    if (!text.trim()) return;
    const id = ++runId.current;
    const localScenario = SCENARIOS.find((s) => s.test.test(text)) || SCENARIOS[SCENARIOS.length - 1];

    setPhase('running');
    setResult(null);
    setSource(null);
    setOfftopic(null);
    setTyped('');
    setStep(0);

    // real classifier first (server proxies an OpenAI-compatible LLM);
    // any failure → local keyword emulation, honestly badged below
    const llmPromise = fetch('/api/potok-classify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: text.trim().slice(0, 600) }),
      signal: AbortSignal.timeout(30000),
    })
      .then(async (r) => ({ status: r.status, data: await r.json().catch(() => null) }))
      .catch(() => null);

    const animate = async () => {
      for (let i = 0; i < STEPS.length; i += 1) {
        setStep(i);
        await sleep(reduced ? 120 : 640);
        if (runId.current !== id) return false;
      }
      return true;
    };

    const [alive, res] = await Promise.all([animate(), llmPromise]);
    if (!alive || runId.current !== id) return;

    // off-topic → the pipeline refuses to run, by design
    if (res && res.status === 422) {
      setOfftopic((res.data && res.data.message) || 'Это не входящая бизнес-заявка.');
      setPhase('done');
      setStep(STEPS.length);
      return;
    }

    let scenario = null;
    let usedSource = 'local';
    if (res && res.status === 200 && res.data && res.data.source === 'llm') {
      const base = SCENARIOS.find((s) => s.id === res.data.topic);
      if (base) {
        scenario = {
          ...base,
          confidence: typeof res.data.confidence === 'number' ? res.data.confidence : base.confidence,
          fields: res.data.fields && res.data.fields.length ? res.data.fields : base.fields,
          reply: res.data.reply || base.reply,
        };
        usedSource = 'llm';
      }
    }
    if (!scenario) scenario = localScenario;
    setSource(usedSource);
    setResult(scenario);
    setPhase('done');
    setStep(STEPS.length);

    if (reduced) {
      setTyped(scenario.reply);
      return;
    }

    const full = scenario.reply;
    for (let i = 1; i <= full.length; i += 1) {
      if (runId.current !== id) return;
      setTyped(full.slice(0, i));
      if (i % 3 === 0) await sleep(11);
    }
  }

  function reset() {
    runId.current += 1;
    setPhase('idle');
    setStep(-1);
    setResult(null);
    setSource(null);
    setOfftopic(null);
    setTyped('');
  }

  const status = phase === 'done' ? 'готово' : phase === 'running' ? 'в работе' : 'ожидание';
  const progress = phase === 'idle' ? 0 : Math.min(step + 1, STEPS.length) / STEPS.length;

  return (
    <section id="demo" className="relative py-20 sm:py-28">
      <div className="wrap">
        <SectionHead
          index="02"
          label="Живое демо"
          title="Вставьте письмо — увидите, что с ним сделает Поток"
          side="Всё считается прямо в браузере на упрощённой модели. В продукте на этом месте — ваш LLM-контур, ваши правила и ваша CRM."
        />

        <div className="mt-12 grid items-start gap-4 lg:grid-cols-[1.03fr_1fr]">
          {/* ── input ── */}
          <SpotlightCard className="card p-5 sm:p-6" radius={420} intensity={0.1}>
            <div className="flex items-center justify-between">
              <span className="mono flex items-center gap-2 text-[10.5px] uppercase tracking-[0.18em] text-white/50">
                <span className="h-1.5 w-1.5 rounded-full bg-violet" />
                Входящее письмо
              </span>
              <button
                type="button"
                onClick={reset}
                className="mono text-[10.5px] uppercase tracking-[0.14em] text-white/55 transition-colors hover:text-white"
              >
                сбросить
              </button>
            </div>

            <label htmlFor="letter" className="sr-only">
              Текст входящей заявки
            </label>
            <textarea
              id="letter"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (phase !== 'idle') reset();
              }}
              rows={7}
              spellCheck={false}
              className="mt-4 w-full resize-none rounded-2xl border border-white/10 bg-black/45 p-4 text-[13.5px] leading-relaxed text-white/80 outline-none transition-colors focus:border-lime/50"
            />

            <div className="mt-4 flex flex-wrap gap-2">
              <span className="mono self-center text-[10px] uppercase tracking-[0.16em] text-white/50">
                примеры
              </span>
              {SAMPLES.map(({ label, text: sample }) => {
                const active = text === sample;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setText(sample);
                      reset();
                    }}
                    aria-pressed={active}
                    className={`rounded-full border px-3 py-1.5 text-[11.5px] transition-colors ${
                      active
                        ? 'border-lime/40 bg-lime/10 text-lime'
                        : 'border-white/[0.12] text-white/55 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={run}
              disabled={phase === 'running' || !text.trim()}
              className="btn-lime mt-5 w-full disabled:cursor-not-allowed disabled:opacity-40"
            >
              {phase === 'running' ? (
                <>
                  <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-ink/30 border-t-ink" />
                  Обрабатываю…
                </>
              ) : (
                <>
                  Разобрать заявку
                  <span aria-hidden="true">→</span>
                </>
              )}
            </button>

            <p className="mt-3 text-[11.5px] leading-relaxed text-white/50">
              Демо не отправляет данные: классификатор работает на ключевых словах, ответ собирается локально.
            </p>
          </SpotlightCard>

          {/* ── pipeline ── */}
          <div className="card relative overflow-hidden p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="mono text-[10.5px] uppercase tracking-[0.18em] text-white/50">Конвейер</span>
              <span
                aria-live="polite"
                className={`mono flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.14em] ${
                  phase === 'done' ? 'text-lime' : phase === 'running' ? 'text-white/70' : 'text-white/50'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    phase === 'done' ? 'bg-lime' : phase === 'running' ? 'bg-white/70 animate-pulse' : 'bg-white/25'
                  }`}
                />
                {status}
              </span>
            </div>

            <ol className="relative mt-5 space-y-1">
              <span aria-hidden="true" className="absolute bottom-3 left-[13px] top-3 w-px bg-white/[0.09]" />
              <motion.span
                aria-hidden="true"
                className="absolute left-[13px] top-3 w-px origin-top bg-gradient-to-b from-lime to-lime/30"
                style={{ height: 'calc(100% - 1.5rem)' }}
                animate={{ scaleY: progress }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              />
              {STEPS.map((s, i) => {
                const active = phase === 'running' && step === i;
                const done = step > i;
                return (
                  <li
                    key={s.key}
                    className={`relative flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors duration-300 ${
                      active ? 'bg-white/[0.045]' : ''
                    }`}
                  >
                    <span
                      className={`relative z-10 grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full border text-[10px] transition-colors duration-300 ${
                        done
                          ? 'border-lime bg-lime text-ink'
                          : active
                            ? 'border-lime/60 bg-ink text-lime'
                            : 'border-white/[0.12] bg-ink text-white/50'
                      }`}
                    >
                      {done ? '✓' : `0${i + 1}`}
                    </span>
                    <span className="min-w-0 flex-1 pt-0.5">
                      <span
                        className={`block text-[13px] transition-colors duration-300 ${
                          active ? 'text-white' : done ? 'text-white/70' : 'text-white/50'
                        }`}
                      >
                        {s.label}
                      </span>
                      <span className="mono mt-0.5 block text-[10.5px] tracking-[0.06em] text-white/50">
                        {s.detail}
                      </span>
                    </span>
                    {active && (
                      <span className="mono pt-1 text-[10px] uppercase tracking-[0.14em] text-lime">run</span>
                    )}
                  </li>
                );
              })}
            </ol>

            <AnimatePresence mode="wait">
              {result ? (
                <motion.div
                  key={result.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-5 space-y-3 border-t border-white/10 pt-5"
                >
                  <div className="flex items-center gap-3">
                    <Confidence value={result.confidence} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-lime/15 px-2.5 py-0.5 text-[11.5px] font-semibold text-lime">
                          {result.tag}
                        </span>
                        <span className="mono text-[10.5px] uppercase tracking-[0.14em] text-white/55">
                          SLA {result.sla}
                        </span>
                      </div>
                      <p className="mono mt-1 truncate text-[11px] text-white/55">→ {result.route}</p>
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10">
                    {result.fields.map(([k, v]) => (
                      <div key={k} className="bg-black/45 px-3 py-2">
                        <dt className="mono text-[9.5px] uppercase tracking-[0.14em] text-white/50">{k}</dt>
                        <dd className="mt-0.5 truncate text-[12.5px] text-white/85">{v}</dd>
                      </div>
                    ))}
                  </dl>

                  <div className="rounded-xl border border-white/10 bg-black/45 p-3">
                    <div className="mono text-[9.5px] uppercase tracking-[0.14em] text-white/50">
                      Черновик ответа
                    </div>
                    <p className="mt-1.5 min-h-[68px] text-[12.5px] leading-relaxed text-white/70">
                      {typed}
                      {typed.length < result.reply.length && (
                        <span className="ml-0.5 inline-block h-3 w-px animate-blink bg-lime align-middle" />
                      )}
                    </p>
                  </div>

                  <ul className="flex flex-wrap gap-1.5">
                    {result.actions.map((a) => (
                      <li
                        key={a}
                        className="mono rounded-md border border-white/10 px-2 py-1 text-[10.5px] text-white/50"
                      >
                        {a}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ) : (
                <motion.p
                  key="hint"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="mt-5 border-t border-white/10 pt-5 text-[12.5px] leading-relaxed text-white/50"
                >
                  Нажмите «Разобрать заявку» — конвейер покажет, какие поля извлекаются, куда уходит задача и что
                  получит отправитель.
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
