import Link from "next/link";

/** Monogram: a square with an S-shaped cut, drawn as two offset bars. */
export function BrandMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="1" y="1" width="22" height="22" rx="5" fill="var(--fg)" />
      <path d="M7 8.5h10M7 12h10M7 15.5h10" stroke="var(--bg)" strokeWidth="1.6" strokeLinecap="round" opacity=".25" />
      <path d="M16.5 7.5H9.25a1.75 1.75 0 0 0 0 3.5h5.5a1.75 1.75 0 0 1 0 3.5H7.5" fill="none" stroke="var(--bg)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="17" cy="16.5" r="1.3" fill="var(--accent)" />
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2 rounded-md font-semibold tracking-tight text-fg" aria-label="Saisanith Tools home">
      <BrandMark />
      <span className="text-[15px]">
        Saisanith<span className="font-normal text-fg-muted"> Tools</span>
      </span>
    </Link>
  );
}
