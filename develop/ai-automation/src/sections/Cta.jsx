import { motion, useReducedMotion } from 'framer-motion';
import Aurora from '../fx/Aurora.jsx';
import Magnet from '../fx/Magnet.jsx';
import SplitReveal from '../fx/SplitReveal.jsx';
import StarButton from '../fx/StarButton.jsx';

export default function Cta() {
  const reduced = useReducedMotion();

  return (
    <section id="cta" className="relative overflow-hidden border-t border-white/[0.07] py-24 sm:py-32">
      <Aurora className="opacity-80" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-[7%] -z-10 select-none text-center font-display text-[20vw] leading-[0.72] text-white/[0.03]"
      >
        поток
      </div>

      <div className="wrap relative text-center">
        <p className="label">08 — Начать</p>

        <h2 className="display mx-auto mt-6 max-w-[24ch] text-[clamp(2rem,4.4vw,3.5rem)]">
          <SplitReveal lines={['Покажите один процесс,']} />
          <SplitReveal
            lines={['который съедает больше', 'всего времени']}
            delay={0.12}
            wordClassName="text-white/45"
          />
        </h2>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.8, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="lead mx-auto mt-6 max-w-[30rem]"
        >
          За 30 минут разберём его и скажем честно: есть ли что автоматизировать, сколько это сэкономит и стоит ли
          начинать.
        </motion.p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Magnet strength={0.3} radius={60}>
            <StarButton href="mailto:hi@potok.demo" className="btn-lime px-7 py-3.5 text-sm">
              Записаться на разбор
              <span aria-hidden="true">→</span>
            </StarButton>
          </Magnet>
          <a href="#demo" className="btn-ghost">
            Покрутить демо
          </a>
        </div>

        <ul className="mono mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[10px] uppercase tracking-[0.18em] text-white/50">
          <li>30 минут</li>
          <li aria-hidden="true">·</li>
          <li>без презентации</li>
          <li aria-hidden="true">·</li>
          <li>с разбором вашего процесса</li>
        </ul>

        {!reduced && (
          <motion.div
            aria-hidden="true"
            className="mx-auto mt-14 h-px w-24 bg-gradient-to-r from-transparent via-lime/60 to-transparent"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}
      </div>
    </section>
  );
}
