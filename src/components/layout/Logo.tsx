// A rising "A": two strokes meet at a peak, with a single point where the crossbar would be.
// It reads as an agency mark and as growth. The tile takes the theme's accent gradient.
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="relative inline-flex shrink-0 items-center justify-center rounded-[9px] bg-[image:var(--metal-soft)] shadow-[inset_0_1px_0_rgb(255_255_255/0.45),inset_0_0_0_1px_rgb(255_255_255/0.14),0_6px_18px_-8px_var(--glow-strong)]"
      style={{ width: size, height: size }}
    >
      <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 24 24" fill="none">
        <path d="M5 19.5 12 5.5l7 14" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="12" cy="14.6" r="2" fill="#fff" />
      </svg>
    </span>
  )
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className={`text-[17px] font-semibold tracking-[-0.03em] ${light ? 'text-white' : 'text-ink'}`}>
        Agency<span className="display text-[19px] italic font-normal">Pulse</span>
      </span>
    </span>
  )
}
