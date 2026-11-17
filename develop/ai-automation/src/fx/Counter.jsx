import { useEffect, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'framer-motion';

/**
 * Counts up once the element enters the viewport. Values are formatted with
 * ru-RU grouping so "248" and "1 900" read the same way as the rest of the page.
 */
export default function Counter({
  to,
  duration = 1.6,
  decimals = 0,
  suffix = '',
  prefix = '',
  className = '',
  as: Tag = 'span',
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-90px' });
  const reduced = useReducedMotion();
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return undefined;
    if (reduced) {
      setValue(to);
      return undefined;
    }
    const controls = animate(0, to, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setValue(v),
    });
    return () => controls.stop();
  }, [inView, to, duration, reduced]);

  const shown = decimals
    ? value.toFixed(decimals).replace('.', ',')
    : Math.round(value).toLocaleString('ru-RU');

  return (
    <Tag ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {shown}
      {suffix}
    </Tag>
  );
}
