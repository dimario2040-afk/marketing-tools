import SectionHead from '../fx/SectionHead.jsx';
import Reveal from '../fx/Reveal.jsx';
import Odometer from '../fx/Odometer.jsx';
import { STATS } from '../data/scenarios.js';

export default function Stats() {
  return (
    <section id="numbers" className="relative py-20 sm:py-28">
      <div className="wrap">
        <SectionHead
          index="03"
          label="Цифры"
          title="Рынок уже всё решил. Вопрос — как дойти до эффекта"
          side="Цифры ниже — не наши. Это публичные исследования, по которым видно: внедрений много, измеримого результата — меньше."
        />

        <div className="mt-14 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map((stat, i) => (
            <Reveal key={stat.label} delay={i * 0.08} className="h-full">
              <div className="group flex h-full flex-col border-t border-white/[0.12] pt-5 transition-colors duration-500 hover:border-lime/40">
                <div className="num flex items-baseline text-[clamp(2.4rem,4.6vw,3.4rem)] leading-none text-white">
                  <Odometer to={stat.value} />
                  <span className="ml-1 text-[0.5em] text-lime">{stat.suffix}</span>
                </div>
                <p className="mt-4 max-w-[16rem] flex-1 text-[13px] leading-[1.55] text-white/60">{stat.label}</p>
                <p className="mono mt-3 text-[10px] uppercase tracking-[0.16em] text-white/50">{stat.source}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
