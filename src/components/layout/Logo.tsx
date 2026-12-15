import { useId } from 'react'

// A shield (insurance) with a heartbeat line running through it (the pulse of the agency).
export function LogoMark({ size = 30 }: { size?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <defs>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#c9c9d1" />
          <stop offset="100%" stopColor="#7a7a84" />
        </linearGradient>
        <linearGradient id={`o${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff9a5c" />
          <stop offset="100%" stopColor="#ff5a00" />
        </linearGradient>
      </defs>
      <path
        d="M16 2.5 27 6.6v8.2c0 7-4.6 12.3-11 14.7C9.6 27.1 5 21.8 5 14.8V6.6L16 2.5Z"
        fill="#0b0b0d"
        stroke={`url(#s${id})`}
        strokeWidth="1.4"
      />
      <path
        d="M8.5 16.5h3.6l2-4.6 3.4 8.6 2.4-6 1.3 2h2.5"
        stroke="rgb(255 255 255 / 0.18)"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        className="trace"
        d="M8.5 16.5h3.6l2-4.6 3.4 8.6 2.4-6 1.3 2h2.5"
        stroke={`url(#s${id})`}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.7" cy="16.5" r="1.7" fill={`url(#o${id})`} />
    </svg>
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
