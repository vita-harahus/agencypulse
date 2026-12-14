export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="9" fill="#0F766E" />
      <path
        d="M6 17h4.5l2.5-6 4 11 3-8 1.6 3H26"
        stroke="#fff"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="26" cy="17" r="2.2" fill="#F59E0B" />
    </svg>
  )
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark />
      <span className={`text-[16px] font-semibold tracking-[-0.02em] ${light ? 'text-white' : ''}`}>AgencyPulse</span>
    </span>
  )
}
