import { motion, useReducedMotion } from 'framer-motion';

/** Viewport reveal. Slightly slower and softer than the default fade-up. */
export default function Reveal({
  children,
  delay = 0,
  y = 26,
  className = '',
  as = 'div',
  once = true,
  amount = 0.35,
}) {
  const reduced = useReducedMotion();
  const MotionTag = motion[as] ?? motion.div;

  if (reduced) {
    const Tag = as;
    return <Tag className={className}>{children}</Tag>;
  }

  return (
    <MotionTag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount }}
      transition={{ duration: 0.8, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </MotionTag>
  );
}
