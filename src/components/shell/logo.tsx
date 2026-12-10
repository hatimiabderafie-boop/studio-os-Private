export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <span className={`grid place-items-center rounded-lg bg-fg ${className}`} aria-hidden>
      <svg viewBox="0 0 20 20" className="size-[55%]" fill="#09090b">
        <rect x="2" y="11" width="3" height="7" rx="1" />
        <rect x="6.5" y="8" width="3" height="10" rx="1" />
        <rect x="11" y="5" width="3" height="13" rx="1" />
        <rect x="15.5" y="2" width="3" height="16" rx="1" />
      </svg>
    </span>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5 px-2 font-display text-[15px] font-semibold text-fg">
      <LogoMark />
      Studio OS
    </div>
  );
}
