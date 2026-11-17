/**
 * Infinite horizontal ticker. Two identical tracks sit side by side and the
 * whole row is translated by exactly -50%, so the loop is seamless without JS.
 * Hover pauses it (see `.marquee-host` in index.css).
 */
export default function Marquee({
  items,
  duration = 42,
  reverse = false,
  className = '',
  itemClassName = '',
  separator = '·',
  ariaLabel,
}) {
  const track = (
    <div className="flex shrink-0 items-center" aria-hidden="true">
      {items.map((item, i) => (
        <span key={`${item}-${i}`} className={`flex items-center whitespace-nowrap ${itemClassName}`}>
          {item}
          <span className="mx-5 text-white/40 sm:mx-7" aria-hidden="true">
            {separator}
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      className={`marquee-host marquee-mask overflow-hidden ${className}`}
      aria-label={ariaLabel}
      role={ariaLabel ? 'group' : undefined}
    >
      <div
        className={`marquee ${reverse ? 'marquee-reverse' : ''}`}
        style={{ '--marquee-duration': `${duration}s` }}
      >
        {track}
        {track}
      </div>
    </div>
  );
}
