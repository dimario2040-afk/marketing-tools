import { useEffect, useRef } from 'react';

/**
 * Subtle 3D tilt with a moving highlight. Rotation is clamped to a few degrees —
 * enough to feel physical, not enough to break the type on the card.
 */
export default function TiltCard({
  children,
  className = '',
  max = 4,
  scale = 1.005,
  glare = true,
  style,
  ...rest
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (window.matchMedia('(pointer: coarse)').matches) return undefined;

    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let active = 0;
    let current = 0;

    const paint = () => {
      el.style.transform = `perspective(900px) rotateX(${cy.toFixed(2)}deg) rotateY(${tx.toFixed(2)}deg) scale(${(
        1 + (scale - 1) * current
      ).toFixed(4)})`;
      if (glare) el.style.setProperty('--tilt-glare', current.toFixed(3));
      const settled =
        Math.abs(tx - cx) < 0.02 && Math.abs(ty - cy) < 0.02 && Math.abs(current - active) < 0.01;
      raf = settled ? 0 : requestAnimationFrame(paint);
    };

    const loop = () => {
      cx += (tx - cx) * 0.14;
      cy += (ty - cy) * 0.14;
      current += (active - current) * 0.14;
      paint();
    };

    const run = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const onMove = (e) => {
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      tx = px * max * 2;
      ty = -py * max * 2;
      el.style.setProperty('--gx', `${((px + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${((py + 0.5) * 100).toFixed(1)}%`);
      active = 1;
      run();
    };

    const onLeave = () => {
      tx = 0;
      ty = 0;
      active = 0;
      run();
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      if (raf) cancelAnimationFrame(raf);
      el.style.transform = '';
    };
  }, [glare, max, scale]);

  return (
    <div
      ref={ref}
      {...rest}
      style={{ ...style, transformStyle: 'preserve-3d' }}
      className={`relative will-change-transform ${glare ? 'tilt-glare' : ''} ${className}`}
    >
      {children}
    </div>
  );
}
