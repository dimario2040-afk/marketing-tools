import { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import Reveal from '../fx/Reveal.jsx';
import SpotlightCard from '../fx/SpotlightCard.jsx';

const BARS = [
  { label: 'Используют ИИ хотя бы где-то', value: 88, tone: 'bar-muted' },
  { label: 'Видят измеримый эффект в деньгах', value: 39, tone: 'bar-lime' },
];

export default function Gap() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-120px' });
  const reduced = useReducedMotion();

  return (
    <section aria-labelledby="gap-title" className="relative py-20 sm:py-28">
      <div className="wrap grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16">
        <Reveal>
          <p className="label">Проблема</p>
          <h2 id="gap-title" className="section-title mt-5 max-w-[20ch]">
            Почему пилоты не доезжают до продакшена
          </h2>
          <p className="lead mt-6 max-w-[34rem]">
            Ломается не модель. Ломается процесс, к которому её прикрутили: нет владельца, нет метрики, нет стыка с
            CRM. Мы начинаем с процесса и метрики, а модель ставим внутрь — поэтому первый результат видно на
            третьей неделе, а не «когда-нибудь».
          </p>

          <dl className="mt-10 grid max-w-md grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-white/[0.06]">
            {[
              ['на 3-й неделе', 'первый процесс в продакшене'],
              ['2 метрики', 'часы и деньги, до и после'],
            ].map(([big, small]) => (
              <div key={big} className="bg-coal/90 px-5 py-4">
                <dt className="font-display text-[14px] text-white">{big}</dt>
                <dd className="mt-1 text-[12px] leading-snug text-white/55">{small}</dd>
              </div>
            ))}
          </dl>
        </Reveal>

        <Reveal delay={0.1}>
          <SpotlightCard className="card p-6 sm:p-8" color="155, 232, 255" intensity={0.1}>
            <div ref={ref} className="space-y-9">
              {BARS.map((bar, i) => (
                <div key={bar.label}>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-[13px] text-white/65">{bar.label}</span>
                    <span className="num text-2xl text-white">
                      {bar.value}
                      <span className="ml-0.5 text-sm text-white/50">%</span>
                    </span>
                  </div>
                  <div className="relative mt-3 h-[3px] overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      className={`absolute inset-y-0 left-0 rounded-full ${bar.tone}`}
                      initial={{ width: 0 }}
                      animate={{ width: inView ? `${bar.value}%` : 0 }}
                      transition={{
                        duration: reduced ? 0 : 1.3,
                        delay: reduced ? 0 : 0.15 + i * 0.18,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    />
                  </div>
                </div>
              ))}

              <div className="border-t border-white/10 pt-6">
                <p className="num flex items-baseline gap-2 text-[clamp(2rem,3.4vw,2.6rem)] leading-none text-white">
                  49
                  <span className="text-[0.45em] text-lime">п.п.</span>
                </p>
                <p className="mt-3 max-w-sm text-[12.5px] leading-relaxed text-white/50">
                  Разрыв между «используем ИИ» и «ИИ окупился» воспроизводится в исследованиях McKinsey, PwC,
                  Deloitte и MIT.
                </p>
              </div>
            </div>
          </SpotlightCard>
        </Reveal>
      </div>
    </section>
  );
}
