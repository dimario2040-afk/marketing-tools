import { useEffect, useRef } from 'react';

/**
 * Pointer-tracked spotlight surface.
 * Same idea as the SpotlightCard pattern from React Bits / 21st.dev: one radial
 * gradient lights the fill, a second (masked to 1px) lights the rim. Position is
 * lerped in rAF so the glow trails the pointer instead of sticking to it.
 */
export default function SpotlightCard({
  children,
  className = '',
  color = '200, 255, 61',
  radius = 340,
  intensity = 0.13,
  rim = 0.45,
  as: Tag = 'div',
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
    let target = 0;
    let current = 0;

    const loop = () => {
      cx += (tx - cx) * 0.18;
      cy += (ty - cy) * 0.18;
      current += (target - current) * 0.1;
      el.style.setProperty('--sx', `${cx.toFixed(1)}px`);
      el.style.setProperty('--sy', `${cy.toFixed(1)}px`);
      el.style.setProperty('--sa', current.toFixed(3));
      const settled =
        Math.abs(target - current) < 0.005 && Math.abs(tx - cx) < 0.4 && Math.abs(ty - cy) < 0.4;
      raf = settled ? 0 : requestAnimationFrame(loop);
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const onMove = (e) => {
      const rect = el.getBoundingClientRect();
      tx = e.clientX - rect.left;
      ty = e.clientY - rect.top;
      if (!current) {
        cx = tx;
        cy = ty;
      }
      target = 1;
      kick();
    };

    const onLeave = () => {
      target = 0;
      kick();
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <Tag
      ref={ref}
      {...rest}
      style={{
        '--spot-color': color,
        '--spot-radius': `${radius}px`,
        '--spot-intensity': intensity,
        '--spot-rim': rim,
        ...style,
      }}
      className={`spot ${className}`}
    >
      {children}
    </Tag>
  );
}
