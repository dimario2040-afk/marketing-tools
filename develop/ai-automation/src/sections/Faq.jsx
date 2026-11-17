import { useState } from 'react';
import { motion } from 'framer-motion';
import Reveal from '../fx/Reveal.jsx';
import { FAQ } from '../data/scenarios.js';

export default function Faq() {
  const [open, setOpen] = useState(0);

  return (
    <section aria-labelledby="faq-title" className="relative py-20 sm:py-28">
      <div className="wrap grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
        <Reveal>
          <p className="label">07 — Вопросы</p>
          <h2 id="faq-title" className="section-title mt-5 max-w-[14ch]">
            Вопросы, которые задают до сделки
          </h2>
          <p className="mt-6 max-w-[24rem] text-[13.5px] leading-relaxed text-white/50">
            Если ответа здесь нет — напишите. Отвечаем без «зависит от задач» и без презентации на 40 слайдов.
          </p>
          <a href="mailto:hi@potok.demo" className="link-u mono mt-6 inline-flex text-[11px] uppercase tracking-[0.16em] text-white/70">
            hi@potok.demo
          </a>
        </Reveal>

        <div className="border-t border-white/10">
          {FAQ.map(([q, a], i) => {
            const isOpen = open === i;
            return (
              <div key={q} className="border-b border-white/10">
                <h3>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? -1 : i)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${i}`}
                    className="group flex w-full items-center justify-between gap-6 py-5 text-left"
                  >
                    <span
                      className={`text-[15px] transition-colors sm:text-[16px] ${
                        isOpen ? 'text-white' : 'text-white/75 group-hover:text-white'
                      }`}
                    >
                      {q}
                    </span>
                    <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/[0.12]">
                      <span className="absolute h-[1px] w-2.5 bg-white/60" />
                      <motion.span
                        className="absolute h-2.5 w-[1px] bg-white/60"
                        animate={{ rotate: isOpen ? 90 : 0, opacity: isOpen ? 0 : 1 }}
                        transition={{ duration: 0.3 }}
                      />
                    </span>
                  </button>
                </h3>
                <div
                  id={`faq-panel-${i}`}
                  role="region"
                  aria-hidden={!isOpen}
                  className="grid transition-all duration-500 ease-out"
                  style={{ gridTemplateRows: isOpen ? '1fr' : '0fr' }}
                >
                  <div className="overflow-hidden">
                    <p className="max-w-[52rem] pb-6 pr-10 text-[13.5px] leading-relaxed text-white/55">{a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
