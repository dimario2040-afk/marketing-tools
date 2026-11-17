import SectionHead from '../fx/SectionHead.jsx';
import Reveal from '../fx/Reveal.jsx';
import TiltCard from '../fx/TiltCard.jsx';
import SpotlightCard from '../fx/SpotlightCard.jsx';
import Magnet from '../fx/Magnet.jsx';
import { PLANS } from '../data/scenarios.js';

export default function Pricing() {
  return (
    <section id="pricing" className="relative py-20 sm:py-28">
      <div className="wrap">
        <SectionHead
          index="06"
          label="Тарифы"
          title="Платите за процесс, а не за токены"
          side="Цены демонстрационные: это витрина концепта, а не действующий прайс."
        />

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {PLANS.map((plan, i) => (
            <Reveal key={plan.name} delay={i * 0.07} className="h-full">
              <TiltCard className={`h-full ${plan.accent ? 'lg:-mt-3' : ''}`} max={3}>
                <SpotlightCard
                  className={`card flex h-full flex-col p-6 sm:p-7 ${
                    plan.accent ? 'border-lime/30 bg-lime/[0.035]' : ''
                  }`}
                  color={plan.accent ? '200, 255, 61' : '255, 255, 255'}
                  intensity={plan.accent ? 0.12 : 0.06}
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-[15px] text-white">{plan.name}</h3>
                    {plan.accent && (
                      <span className="mono rounded-full bg-lime px-2 py-1 text-[9.5px] uppercase tracking-[0.12em] text-ink">
                        чаще всего
                      </span>
                    )}
                  </div>

                  <div className="mt-6 flex h-[3.1rem] items-end gap-1">
                    <span
                      className={`num leading-[0.9] text-white ${
                        plan.compact ? 'text-[clamp(1.45rem,2.3vw,1.75rem)]' : 'text-[clamp(1.9rem,3.2vw,2.4rem)]'
                      }`}
                    >
                      {plan.price}
                    </span>
                  </div>
                  <p className="mt-2 text-[11.5px] leading-snug text-white/50">{plan.note}</p>

                  <ul className="mt-7 flex-1 space-y-2.5">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex gap-2.5 text-[13px] leading-snug text-white/60">
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-lime" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-8">
                    {plan.accent ? (
                      <Magnet strength={0.16} radius={30} className="w-full">
                        <a href="#cta" className="btn-lime w-full">
                          {plan.cta}
                        </a>
                      </Magnet>
                    ) : (
                      <a href="#cta" className="btn-ghost w-full">
                        {plan.cta}
                      </a>
                    )}
                  </div>
                </SpotlightCard>
              </TiltCard>
            </Reveal>
          ))}
        </div>

        <p className="mt-8 text-[12px] leading-relaxed text-white/50">
          Место — это сотрудник, чьи входящие обрабатывает конвейер. Документы не тарифицируются отдельно.
        </p>
      </div>
    </section>
  );
}
