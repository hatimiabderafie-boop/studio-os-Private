export function Logo() {
  return (
    <div className="flex items-center gap-2.5 px-2 font-display text-lg font-bold text-white">
      <span className="grid size-[30px] place-items-center rounded-[9px] bg-gradient-to-br from-acc to-vio" aria-hidden>
        <svg viewBox="0 0 20 20" className="size-4" fill="white">
          <rect x="2" y="11" width="3" height="7" rx="1" />
          <rect x="6.5" y="8" width="3" height="10" rx="1" />
          <rect x="11" y="5" width="3" height="13" rx="1" />
          <rect x="15.5" y="2" width="3" height="16" rx="1" />
        </svg>
      </span>
      Studio OS
    </div>
  );
}
