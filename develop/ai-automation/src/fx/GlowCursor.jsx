import { useEffect, useRef } from 'react';

/**
 * "Glow Cursor" — a soft light that trails the pointer and a crisp dot that
 * sticks to it. Same idea as the Glow Cursor / Blob Cursor entries on
 * React Bits, but as two cheap fixed layers driven by one rAF lerp.
 * Desktop + fine pointers only; reduced motion turns it off entirely.
 */
export default function GlowCursor() {
  const glowRef = useRef(null);
  const dotRef = useRef(null);

  useEffect(() => {
    const glow = glowRef.current;
    const dot = dotRef.current;
    if (!glow || !dot) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (!window.matchMedia('(pointer: fine)').matches) return undefined;

    let tx = -200;
    let ty = -200;
    let gx = tx;
    let gy = ty;
    let on = false;
    let raf = 0;

    const loop = () => {
      gx += (tx - gx) * 0.12;
      gy += (ty - gy) * 0.12;
      glow.style.transform = `translate3d(${gx - 190}px, ${gy - 190}px, 0)`;
      dot.style.transform = `translate3d(${tx - 3}px, ${ty - 3}px, 0)`;
      const settled = Math.abs(tx - gx) < 0.3 && Math.abs(ty - gy) < 0.3;
      raf = settled ? 0 : requestAnimationFrame(loop);
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const onMove = (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!on) {
        on = true;
        gx = tx;
        gy = ty;
        glow.style.opacity = '1';
        dot.style.opacity = '1';
      }
      kick();
    };

    const onLeave = () => {
      on = false;
      glow.style.opacity = '0';
      dot.style.opacity = '0';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div
        ref={glowRef}
        aria-hidden="true"
        className="glow-cursor pointer-events-none fixed left-0 top-0 z-[70] h-[380px] w-[380px] rounded-full opacity-0"
        style={{ transition: 'opacity 0.5s ease' }}
      />
      <div
        ref={dotRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[70] h-1.5 w-1.5 rounded-full bg-lime opacity-0 mix-blend-screen"
        style={{ transition: 'opacity 0.4s ease', boxShadow: '0 0 12px rgba(200,255,61,0.9)' }}
      />
    </>
  );
}
