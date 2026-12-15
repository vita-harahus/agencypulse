// A rising "A": two strokes meet at a peak, with a single point where the crossbar would be.
// It reads as an agency mark and as growth. The tile follows the theme: a dim neon edge in dark, orange in light.
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="mark-tile relative inline-flex shrink-0 items-center justify-center rounded-[9px]"
      style={{ width: size, height: size }}
    >
      <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 24 24" fill="none">
        <path
          d="M5 19.5 12 5.5l7 14"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="14.6" r="2" fill="currentColor" />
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
