import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';

/**
 * Odometer counter — digits roll into place in dedicated columns instead of a
 * single counting number (the "Counter" pattern from React Bits). Grouping
 * stays ru-RU, non-digit characters (spaces, %, dots) render as-is.
 */
export default function Odometer({ to, duration = 1.5, className = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  const reduced = useReducedMotion();
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (inView) setStarted(true);
  }, [inView]);

  const formatted = Math.round(to).toLocaleString('ru-RU');
  const chars = formatted.split('');
  let digitIndex = -1;

  return (
    <span ref={ref} className={`inline-flex items-baseline ${className}`}>
      {chars.map((char, i) => {
        const isDigit = /\d/.test(char);
        if (isDigit) digitIndex += 1;

        if (!isDigit || reduced) {
          return (
            <span key={i} className="inline-block">
              {char}
            </span>
          );
        }

        const digit = Number(char);
        const delay = 0.12 + digitIndex * 0.09;

        return (
          <span
            key={i}
            className="inline-block overflow-hidden"
            style={{ height: '1em', lineHeight: '1em' }}
          >
            <motion.span
              className="block"
              initial={{ y: 0 }}
              animate={{ y: started ? `-${digit}em` : 0 }}
              transition={{ duration, delay, ease: [0.16, 1, 0.3, 1] }}
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <span key={n} className="block" style={{ height: '1em', lineHeight: '1em' }}>
                  {n}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
      <span className="sr-only">{formatted}</span>
    </span>
  );
}
