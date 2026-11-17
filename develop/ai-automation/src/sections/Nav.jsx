import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Magnet from '../fx/Magnet.jsx';

const LINKS = [
  ['Демо', '#demo'],
  ['Цифры', '#numbers'],
  ['Процесс', '#how'],
  ['Тарифы', '#pricing'],
];

function Mark({ className = 'h-8 w-8' }) {
  return (
    <span
      className={`relative grid place-items-center overflow-hidden rounded-[10px] bg-lime text-ink ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 7h11" strokeLinecap="round" />
        <path d="M4 12h16" strokeLinecap="round" />
        <path d="M4 17h7" strokeLinecap="round" />
        <circle cx="18.5" cy="7" r="1.6" fill="currentColor" stroke="none" />
      </svg>
    </span>
  );
}

export default function Nav() {
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${
          solid ? 'border-b border-white/10 bg-ink/80 backdrop-blur-xl' : 'border-b border-transparent'
        }`}
      >
        <div className="wrap flex h-16 items-center justify-between gap-6 sm:h-[72px]">
          <a href="#top" className="flex shrink-0 items-center gap-2.5" aria-label="Поток — на главную">
            <Mark />
            <span className="font-display text-[15px] tracking-tight text-white">поток</span>
          </a>

          <nav aria-label="Основная навигация" className="hidden items-center gap-8 md:flex">
            {LINKS.map(([label, href]) => (
              <a key={href} href={href} className="roll text-[13px] text-white/55 transition-colors hover:text-white">
                <span>{label}</span>
                <span aria-hidden="true">{label}</span>
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <a href="#demo" className="hidden text-[13px] text-white/50 transition-colors hover:text-white sm:block">
              Смотреть демо
            </a>
            <Magnet strength={0.2} radius={40} className="hidden sm:block">
              <a href="#cta" className="btn-lime btn-sm">
                Пилот за 3 недели
              </a>
            </Magnet>

            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
              className="grid h-10 w-10 place-items-center rounded-full border border-white/[0.12] md:hidden"
            >
              <span className="relative block h-3 w-4">
                <span
                  className={`absolute left-0 h-[1.5px] w-full bg-white transition-all duration-300 ${
                    open ? 'top-1.5 rotate-45' : 'top-0'
                  }`}
                />
                <span
                  className={`absolute left-0 h-[1.5px] w-full bg-white transition-all duration-300 ${
                    open ? 'top-1.5 -rotate-45' : 'top-3'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="fixed inset-0 z-40 bg-ink/95 backdrop-blur-xl md:hidden"
          >
            <div className="wrap flex h-full flex-col justify-center gap-1 pb-16 pt-20">
              {LINKS.map(([label, href], i) => (
                <motion.a
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.06 * i + 0.08, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="flex items-baseline justify-between border-b border-white/10 py-4 font-display text-2xl text-white"
                >
                  {label}
                  <span className="mono text-[11px] text-white/50">0{i + 1}</span>
                </motion.a>
              ))}
              <motion.a
                href="#cta"
                onClick={() => setOpen(false)}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.34, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="btn-lime mt-8 w-full"
              >
                Пилот за 3 недели
              </motion.a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
