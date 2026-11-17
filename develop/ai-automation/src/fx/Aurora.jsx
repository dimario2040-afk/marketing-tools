/**
 * Layered gradient light for the top of the page. Pure CSS: three soft blobs
 * drifting at different speeds plus a horizon line. Zero pixels are downloaded
 * and it costs one composited layer, unlike a WebGL aurora.
 */
export default function Aurora({ className = '' }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <div
        className="absolute -left-[10%] -top-[22%] h-[52vw] w-[52vw] rounded-full opacity-[0.5] blur-[110px] animate-drift"
        style={{
          background: 'radial-gradient(circle at 45% 45%, rgba(139,123,255,0.55), transparent 62%)',
          animationDelay: '-3s',
        }}
      />
      <div
        className="absolute right-[2%] -top-[30%] h-[46vw] w-[46vw] rounded-full opacity-[0.42] blur-[120px] animate-drift"
        style={{
          background: 'radial-gradient(circle at 55% 45%, rgba(200,255,61,0.42), transparent 64%)',
          animationDelay: '-9s',
          animationDuration: '24s',
        }}
      />
      <div
        className="absolute left-[38%] top-[6%] h-[36vw] w-[36vw] rounded-full opacity-[0.38] blur-[130px] animate-drift"
        style={{
          background: 'radial-gradient(circle at 50% 50%, rgba(155,232,255,0.4), transparent 65%)',
          animationDelay: '-14s',
          animationDuration: '27s',
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-[1px]"
        style={{
          background:
            'linear-gradient(90deg, transparent, rgba(255,255,255,0.16) 30%, rgba(200,255,61,0.3) 50%, rgba(255,255,255,0.16) 70%, transparent)',
        }}
      />
    </div>
  );
}
