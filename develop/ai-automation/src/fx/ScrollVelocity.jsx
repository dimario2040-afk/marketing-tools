import { useRef } from 'react';
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion';

function wrap(min, max, value) {
  const range = max - min;
  return ((((value - min) % range) + range) % range) + min;
}

function Row({ items, baseVelocity, itemClassName, separator }) {
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, { damping: 50, stiffness: 380 });
  const velocityFactor = useTransform(smoothVelocity, [0, 1200], [0, 4.5], { clamp: false });
  const direction = useRef(baseVelocity >= 0 ? 1 : -1);
  const x = useTransform(baseX, (v) => `${wrap(-25, 0, v)}%`);

  useAnimationFrame((_, delta) => {
    let moveBy = Math.abs(baseVelocity) * (delta / 1000) * 3.2;
    const factor = velocityFactor.get();
    if (factor < 0) direction.current = -direction.current;
    else if (factor > 0) direction.current = baseVelocity >= 0 ? 1 : -1;
    moveBy += direction.current * moveBy * Math.abs(factor);
    baseX.set(baseX.get() + moveBy);
  });

  const track = (key) => (
    <div key={key} className="flex shrink-0 items-center" aria-hidden="true">
      {items.map((item, i) => (
        <span key={`${item}-${i}`} className={`flex items-center whitespace-nowrap ${itemClassName}`}>
          {item}
          <span className="mx-5 text-lime/70 sm:mx-7" aria-hidden="true">
            {separator}
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <motion.div style={{ x }} className="flex w-max will-change-transform">
      {track('a')}
      {track('b')}
      {track('c')}
      {track('d')}
    </motion.div>
  );
}

/**
 * "Scroll Velocity" — the marquee runs on its own, but scroll speed pushes it
 * into overdrive (and flips its direction when you scroll up), exactly like
 * the Scroll Velocity entry in React Bits. Four copies of the track sit under
 * a -25%..0 wrap so the loop never shows a seam.
 */
export default function ScrollVelocity({
  items,
  baseVelocity = 1,
  className = '',
  itemClassName = '',
  separator = '＋',
  ariaLabel,
}) {
  const reduced = useReducedMotion();

  if (reduced) {
    return (
      <div
        className={`overflow-hidden ${className}`}
        aria-label={ariaLabel}
        role={ariaLabel ? 'group' : undefined}
      >
        <div className="flex w-max items-center">
          {items.map((item, i) => (
            <span key={`${item}-${i}`} className={`flex items-center whitespace-nowrap ${itemClassName}`}>
              {item}
              <span className="mx-5 text-white/40 sm:mx-7" aria-hidden="true">
                {separator}
              </span>
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`marquee-mask overflow-hidden ${className}`}
      aria-label={ariaLabel}
      role={ariaLabel ? 'group' : undefined}
    >
      <Row items={items} baseVelocity={baseVelocity} itemClassName={itemClassName} separator={separator} />
    </div>
  );
}
