import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import Aurora from '../fx/Aurora.jsx';
import Magnet from '../fx/Magnet.jsx';
import SplitReveal from '../fx/SplitReveal.jsx';
import StarButton from '../fx/StarButton.jsx';

const FACTS = [
  ['3 недели', 'от созвона до первого процесса в продакшене'],
  ['0 замен', 'работаем поверх вашей CRM и почты'],
  ['1 метрика', 'экономим часы, считаем в деньгах'],
];

const INBOX = [
  ['Счёт №184-А', 'ООО «Северный ветер»', 'Финансы', '97%', '1С'],
  ['Партия 22-Б с дефектом', 'ООО «Гранит»', 'Претензия', '94%', 'Сервис'],
  ['КП на 40 сотрудников', 'ООО «Темп»', 'Продажи', '91%', 'amoCRM'],
];

export default function Hero() {
  const reduced = useReducedMotion();
  // The preloader curtain lifts at ~0.9 s; hero choreography starts after it.
  const T = reduced ? 0 : 0.92;
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 110, damping: 18, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 110, damping: 18, mass: 0.4 });

  const onMove = (e) => {
    if (reduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    rawX.set(((e.clientX - rect.left) / rect.width - 0.5) * 18);
    rawY.set(((e.clientY - rect.top) / rect.height - 0.5) * 14);
  };

  const onLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <section
      id="top"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="relative overflow-hidden pb-16 pt-28 sm:pb-24 sm:pt-36 lg:pb-28 lg:pt-40"
    >
      <Aurora />
      <div className="grid-lines pointer-events-none absolute inset-0 -z-10" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-b from-transparent to-ink" />

      <div className="wrap">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: T + 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-wrap items-center gap-3"
        >
          <span className="eyebrow">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime opacity-70" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime" />
            </span>
            Внедряем, а не продаём лицензии
          </span>
          <span className="mono text-[10.5px] uppercase tracking-[0.2em] text-white/50">
            01 — автоматизация входящего потока
          </span>
        </motion.div>

        <div className="mt-8 grid items-center gap-14 lg:mt-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
          <div>
            <h1 className="display text-[clamp(2.35rem,5.6vw,4.55rem)] leading-[1.02]">
              <SplitReveal lines={['Рутина', 'уходит.']} delay={T + 0.1} />
              <SplitReveal lines={['Остаётся', 'работа.']} delay={T + 0.26} wordClassName="shiny-text" />
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: T + 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="lead mt-7 max-w-[34rem]"
            >
              Поток читает входящие письма, заявки и документы, вытаскивает из них поля, раскладывает по вашим
              процессам и пишет ответ. Без замены CRM и без «пилота ради пилота».
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: T + 0.68, ease: [0.16, 1, 0.3, 1] }}
              className="mt-9 flex flex-wrap items-center gap-3"
            >
              <Magnet strength={0.22} radius={44}>
                <StarButton href="#demo">
                  Попробовать на своей заявке
                  <span aria-hidden="true">→</span>
                </StarButton>
              </Magnet>
              <a href="#numbers" className="btn-ghost">
                Сначала цифры
              </a>
            </motion.div>

            <motion.dl
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: T + 0.9 }}
              className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-line bg-white/[0.06] sm:grid-cols-3"
            >
              {FACTS.map(([big, small]) => (
                <div key={big} className="bg-coal/90 px-5 py-4">
                  <dt className="font-display text-[15px] text-white">{big}</dt>
                  <dd className="mt-1.5 text-[12px] leading-snug text-white/55">{small}</dd>
                </div>
              ))}
            </motion.dl>
          </div>

          {/* product panel */}
          <div className="relative mx-auto w-full max-w-[30rem] lg:max-w-none">
            <motion.div
              style={{ x, y }}
              initial={{ opacity: 0, y: 40, rotate: -1.2 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ duration: 1.1, delay: T + 0.42, ease: [0.16, 1, 0.3, 1] }}
              className="card relative overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <span className="mono flex items-center gap-2 text-[10.5px] uppercase tracking-[0.18em] text-white/50">
                  <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                  Входящие
                </span>
                <span className="mono text-[10.5px] text-white/55">09:41 · 3 новых</span>
              </div>

              <ul className="divide-y divide-white/[0.06]">
                {INBOX.map(([subject, from, tag, conf, target], i) => (
                  <motion.li
                    key={subject}
                    initial={{ opacity: 0, x: 18 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.7, delay: T + 0.78 + i * 0.13, ease: [0.16, 1, 0.3, 1] }}
                    className="group relative px-5 py-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-white/85">{subject}</p>
                        <p className="mt-0.5 truncate text-[11.5px] text-white/50">{from}</p>
                      </div>
                      <span className="mono shrink-0 rounded-full border border-lime/25 bg-lime/10 px-2 py-0.5 text-[10px] text-lime">
                        {conf}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[10.5px]">
                      <span className="mono uppercase tracking-[0.14em] text-white/55">{tag}</span>
                      <span className="text-white/40" aria-hidden="true">
                        →
                      </span>
                      <span className="mono text-white/55">{target}</span>
                    </div>
                  </motion.li>
                ))}
              </ul>

              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 h-24"
                style={{
                  background:
                    'linear-gradient(180deg, transparent, rgba(200,255,61,0.055), transparent)',
                }}
                animate={{ y: ['-30%', '420%'] }}
                transition={{ duration: 6.5, repeat: Infinity, ease: 'linear' }}
              />

              <div className="grid grid-cols-2 divide-x divide-white/[0.08] border-t border-white/10">
                <div className="flex items-center gap-2.5 px-5 py-3">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-violet/15 text-[11px] text-violet">
                    ⚡
                  </span>
                  <div>
                    <p className="mono text-[9px] uppercase tracking-[0.16em] text-white/50">средний ответ</p>
                    <p className="mt-0.5 text-[13px] text-white">2 мин 40 с</p>
                  </div>
                </div>
                <div className="px-5 py-3">
                  <p className="mono text-[9px] uppercase tracking-[0.16em] text-white/50">разобрано сегодня</p>
                  <p className="num mt-0.5 text-[13px] text-white">
                    1 284<span className="ml-1 text-[10px] text-lime">+18%</span>
                  </p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, delay: T + 1.35 }}
              className="mono absolute -right-2 -top-4 hidden rounded-full border border-white/[0.12] bg-ink/85 px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-white/60 backdrop-blur sm:block lg:-right-6"
            >
              SLA 4 ч
            </motion.div>
          </div>
        </div>
      </div>

      <div className="wrap mt-14 hidden items-center gap-3 sm:mt-16 sm:flex">
        <span className="mono text-[10px] uppercase tracking-[0.22em] text-white/50">листайте</span>
        <span className="relative h-px flex-1 overflow-hidden bg-white/10">
          <motion.span
            className="absolute inset-y-0 left-0 w-1/3 bg-lime/70"
            animate={{ x: ['-100%', '320%'] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        </span>
      </div>
    </section>
  );
}
