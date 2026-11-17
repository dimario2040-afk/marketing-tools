import ScrollVelocity from '../fx/ScrollVelocity.jsx';
import { TOOLS } from '../data/scenarios.js';

const ROW_A = TOOLS.slice(0, 6);
const ROW_B = TOOLS.slice(6);

export default function Stack() {
  return (
    <section aria-labelledby="stack-title" className="relative border-y border-white/[0.07] py-10 sm:py-12">
      <div className="wrap mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="stack-title" className="mono text-[10.5px] uppercase tracking-[0.22em] text-white/55">
          Работает поверх того, что уже есть
        </h2>
        <p className="mono text-[10.5px] uppercase tracking-[0.18em] text-white/50">
          12 коннекторов из коробки
        </p>
      </div>

      <ScrollVelocity
        items={ROW_A}
        baseVelocity={1}
        itemClassName="font-display text-[26px] text-white/60 sm:text-[32px]"
        separator="＋"
        ariaLabel="Интеграции: первая часть списка"
      />
      <div className="my-3 sm:my-4" />
      <ScrollVelocity
        items={ROW_B}
        baseVelocity={-1}
        itemClassName="font-display text-[26px] text-white/45 sm:text-[32px]"
        separator="＋"
        ariaLabel="Интеграции: вторая часть списка"
      />
    </section>
  );
}
