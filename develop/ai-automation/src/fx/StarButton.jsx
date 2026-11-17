/**
 * "Star Border" — a bright segment travels the outline of the button forever,
 * like the Star Border entry in React Bits. The beams live inside the button
 * itself (overflow-hidden + oversized rotating conic gradients), so the
 * visible part is a thin light sweeping along the pill's edge.
 */
export default function StarButton({ href, children, className = 'btn-lime', onClick, ...rest }) {
  return (
    <a href={href} onClick={onClick} className={`btn-star ${className}`} {...rest}>
      <span className="star-beam" aria-hidden="true" />
      <span className="star-beam star-beam--b" aria-hidden="true" />
      <span className="relative z-[1] inline-flex items-center gap-2">{children}</span>
    </a>
  );
}
