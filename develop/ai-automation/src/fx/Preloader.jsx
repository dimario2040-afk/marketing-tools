import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

let shownThisSession = false;

/**
 * Award-site curtain: the wordmark rises letter by letter, a hairline fills,
 * then the whole panel sweeps up and hands over to the hero choreography.
 * Plays once per session, skips under reduced motion, and never traps scroll
 * longer than ~1.2 s.
 */
export default function Preloader() {
  const reduced = useReducedMotion();
  const [done, setDone] = useState(shownThisSession || reduced);

  useEffect(() => {
    if (done) return undefined;
    shownThisSession = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timers = [
      setTimeout(() => {
        document.body.style.overflow = prevOverflow;
      }, 1180),
      setTimeout(() => setDone(true), 1700),
    ];
    return () => {
      timers.forEach(clearTimeout);
      document.body.style.overflow = prevOverflow;
    };
  }, [done]);

  if (done) return null;

  const word = 'поток'.split('');

  return (
    <motion.div
      className="pointer-events-none fixed inset-0 z-[100] grid place-items-center bg-ink"
      initial={{ y: 0 }}
      animate={{ y: '-100%' }}
      transition={{ delay: 0.92, duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
      aria-hidden="true"
    >
      <div className="overflow-hidden">
        <div className="flex items-baseline">
          {word.map((letter, i) => (
            <motion.span
              key={i}
              initial={{ y: '112%' }}
              animate={{ y: 0 }}
              transition={{ delay: 0.08 + i * 0.055, duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
              className="display inline-block text-[15vw] leading-none text-white sm:text-[86px]"
            >
              {letter}
            </motion.span>
          ))}
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.52, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="ml-3 inline-block h-2.5 w-2.5 rounded-full bg-lime sm:h-3 sm:w-3"
          />
        </div>
      </div>
      <motion.span
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ delay: 0.3, duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
        className="absolute bottom-[26%] left-1/2 h-px w-40 origin-left bg-gradient-to-r from-lime/70 to-lime/10 sm:w-56"
      />
    </motion.div>
  );
}
