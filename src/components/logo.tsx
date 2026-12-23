export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M3 18 20 3l17 15v15a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" fill="#F7F4EA" />
      <path d="M11 21h18M11 28h11" stroke="#8B5E3C" strokeWidth="3.6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-cream">
      <LogoMark className="size-8 shrink-0" />
      <span className="text-lg font-extrabold tracking-[0.06em]">HOMEVAULT</span>
    </span>
  );
}
