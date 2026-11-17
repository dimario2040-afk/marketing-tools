import { motion, useReducedMotion } from 'framer-motion';

/**
 * Word-by-word mask reveal. Each word sits in an overflow-hidden box and slides
 * up from below — the same trick behind SplitText / BlurText in React Bits.
 * It reads far better than a single fade on a long heading.
 *
 * `lines` keeps the visual line breaks as separate blocks so the mask never
 * clips a descender across a wrap.
 */
export default function SplitReveal({
  lines,
  text,
  className = '',
  wordClassName = '',
  delay = 0,
  stagger = 0.055,
}) {
  const reduced = useReducedMotion();
  const groups = lines ?? [text];
  const words = groups.map((line) => line.split(' '));
  const offsets = words.reduce((acc, line) => [...acc, acc[acc.length - 1] + line.length], [0]);

  if (reduced) {
    return (
      <span className={className}>
        {groups.map((line, i) => (
          <span key={i} className="block">
            {line}
          </span>
        ))}
      </span>
    );
  }

  return (
    <span className={className}>
      {words.map((line, lineIndex) => (
        <span key={lineIndex} className="block">
          {line.map((word, wordIndex) => {
            const i = offsets[lineIndex] + wordIndex;
            return (
              <span
                key={`${word}-${i}`}
                className="inline-block overflow-hidden align-bottom"
                style={{ padding: '0.14em 0 0.18em', margin: '-0.14em 0 -0.18em' }}
              >
                <motion.span
                  className={`inline-block ${wordClassName}`}
                  initial={{ y: '115%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    duration: 1.05,
                    delay: delay + i * stagger,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  {word}
                </motion.span>
                <span className="inline-block w-[0.26em]" aria-hidden="true" />
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}
