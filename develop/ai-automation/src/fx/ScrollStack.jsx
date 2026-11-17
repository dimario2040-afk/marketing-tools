import { useRef } from 'react';
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';

function Layer({ top, depth, approachRef, children }) {
  const { scrollYProgress } = useScroll({
    target: approachRef,
    offset: ['start end', 'start 0.16'],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1 - depth * 0.032]);
  const filter = useTransform(scrollYProgress, [0, 1], ['brightness(1)', `brightness(${1 - depth * 0.22})`]);
  const y = useTransform(scrollYProgress, [0, 1], [0, depth * -7]);

  return (
    <div className="sticky" style={{ top }}>
      <motion.div style={{ scale, filter, y }}>{children}</motion.div>
    </div>
  );
}

/**
 * "Scroll Stack" — cards pin as they reach the top of the viewport and the
 * next card slides over them, dimming and shrinking the ones below. The same
 * pin-and-stack choreography as Scroll Stack on React Bits / Codrops, kept to
 * three layers so it stays cheap.
 *
 * Each layer gets a slightly deeper sticky offset (`step`), so the deck fans
 * out instead of hiding in one line. Refs are stable objects created once, so
 * framer-motion's useScroll can track the *next* card of every layer.
 */
export default function ScrollStack({ items, topOffset = 104, step = 26, className = '' }) {
  const reduced = useReducedMotion();
  const cardsRef = useRef([]);

  const getRef = (i) => {
    if (!cardsRef.current[i]) cardsRef.current[i] = { current: null };
    return cardsRef.current[i];
  };

  return (
    <div className={className}>
      {items.map((item, i) => {
        const isLast = i === items.length - 1;
        const top = topOffset + i * step;
        const attach = (node) => {
          getRef(i).current = node;
        };
        const card = (
          <div ref={attach} className="will-change-transform">
            {item}
          </div>
        );

        if (reduced || isLast) {
          return (
            <div key={i} className="sticky [&:not(:last-child)]:mb-6" style={{ top }}>
              {card}
            </div>
          );
        }
        return (
          <div key={i} className="[&:not(:last-child)]:mb-6">
            <Layer top={top} depth={items.length - 1 - i} approachRef={getRef(i + 1)}>
              {card}
            </Layer>
          </div>
        );
      })}
    </div>
  );
}
