export default function SectionHead({ index, label, title, side, children, className = '' }) {
  return (
    <div className={className}>
      <div className="flex items-center gap-4 border-t border-white/10 pt-5">
        <span className="mono text-[10.5px] tracking-[0.16em] text-white/50">{index}</span>
        <span className="label">{label}</span>
        <span className="ml-auto hidden text-[11px] text-white/40 sm:block" aria-hidden="true">
          ───────
        </span>
      </div>
      <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
        <h2 className="section-title max-w-[24ch]">{title}</h2>
        {side && <p className="max-w-sm text-[13.5px] leading-relaxed text-white/50 lg:pb-1">{side}</p>}
        {children}
      </div>
    </div>
  );
}
